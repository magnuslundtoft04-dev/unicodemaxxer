// How race messages travel: through a free public MQTT broker over a secure
// websocket, not browser-to-browser. Direct (peer-to-peer) connections fail
// between many networks (4G vs. home wifi, school networks); a websocket to a
// broker works from anywhere the website itself works.
//
// Topics, per room code:
//   unicodemaxxer/v1/<CODE>/host       guests → host   { from, msg }
//   unicodemaxxer/v1/<CODE>/all        host → everyone { msg }
//   unicodemaxxer/v1/<CODE>/to/<id>    host → one guest { msg }
// If someone's connection dies, the broker sends their "last will": a guest's
// is a "bye" to the host, the host's is "closed" to everyone.
//
// Everything sent is a name and a place on the ladder – nothing private. The
// brokers are public, so anyone who knows a room code could read along.

import mqtt, { type MqttClient } from 'mqtt'

// Tried in order. Both players normally end up on the first one.
export const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
]

const ROOT = 'unicodemaxxer/v1/'
const CONNECT_TIMEOUT = 6000
// a running room's host sends something every second (BEAT in Race.tsx)
const PROBE = 1300

function topic(code: string, ...rest: string[]) {
  return ROOT + [code, ...rest].join('/')
}

export function newId() {
  return Math.random().toString(36).slice(2, 10)
}

async function connect(will: { topic: string; payload: string }): Promise<MqttClient> {
  for (const url of BROKERS) {
    const client = mqtt.connect(url, {
      clientId: 'umx_' + newId(),
      connectTimeout: CONNECT_TIMEOUT,
      reconnectPeriod: 0,
      keepalive: 10,
      clean: true,
      will: { topic: will.topic, payload: will.payload, qos: 0, retain: false },
    })
    const ok = await new Promise<boolean>((resolve) => {
      const t = setTimeout(() => resolve(false), CONNECT_TIMEOUT)
      client.once('connect', () => { clearTimeout(t); resolve(true) })
      client.once('error', () => { clearTimeout(t); resolve(false) })
    })
    if (ok) {
      // after a drop, try to get back on the same broker
      client.options.reconnectPeriod = 1500
      return client
    }
    client.end(true)
  }
  throw new Error('no broker')
}

function subscribe(client: MqttClient, t: string) {
  return new Promise<void>((resolve, reject) => client.subscribe(t, { qos: 0 }, (err) => (err ? reject(err) : resolve())))
}

export class Room<M> {
  private client: MqttClient
  readonly code: string
  readonly myId: string
  private closed = false

  private constructor(client: MqttClient, code: string, myId: string) {
    this.client = client
    this.code = code
    this.myId = myId
  }

  /**
   * Host a room. `pick` gives a room code; if a room with that code is already
   * running (its host talks every second), another code is picked, so two
   * rooms never share one. `onMessage` gets every guest message with the
   * guest's id.
   */
  static async host<M>(pick: () => string, onMessage: (from: string, msg: M) => void): Promise<Room<M>> {
    for (let tries = 0; ; tries++) {
      const code = pick()
      const myId = newId()
      const client = await connect({ topic: topic(code, 'all'), payload: JSON.stringify({ msg: { type: 'closed' } }) })
      // listen for a moment: is someone already hosting this code?
      let taken = false
      const sniff = (t: string) => { if (t === topic(code, 'all')) taken = true }
      client.on('message', sniff)
      await subscribe(client, topic(code, 'all'))
      await new Promise((r) => setTimeout(r, PROBE))
      client.off('message', sniff)
      client.unsubscribe(topic(code, 'all'))
      if (taken && tries < 5) {
        client.end(true)
        continue
      }
      const room = new Room<M>(client, code, myId)
      client.on('message', (t, buf) => {
        if (room.closed || t !== topic(code, 'host')) return
        try {
          const { from, msg } = JSON.parse(buf.toString())
          if (typeof from === 'string' && msg) onMessage(from, msg as M)
        } catch { /* not ours */ }
      })
      await subscribe(client, topic(code, 'host'))
      return room
    }
  }

  /** Join a room as a guest. `onMessage` gets the host's messages. */
  static async join<M>(code: string, onMessage: (msg: M) => void): Promise<Room<M>> {
    const myId = newId()
    const client = await connect({ topic: topic(code, 'host'), payload: JSON.stringify({ from: myId, msg: { type: 'bye' } }) })
    const room = new Room<M>(client, code, myId)
    client.on('message', (t, buf) => {
      if (room.closed || (t !== topic(code, 'all') && t !== topic(code, 'to', myId))) return
      try {
        const { msg } = JSON.parse(buf.toString())
        if (msg) onMessage(msg as M)
      } catch { /* not ours */ }
    })
    await subscribe(client, topic(code, 'all'))
    await subscribe(client, topic(code, 'to', myId))
    return room
  }

  /** Guest → host. */
  send(msg: M) {
    if (!this.closed) this.client.publish(topic(this.code, 'host'), JSON.stringify({ from: this.myId, msg }))
  }

  /** Host → everyone. */
  broadcast(msg: M) {
    if (!this.closed) this.client.publish(topic(this.code, 'all'), JSON.stringify({ msg }))
  }

  /** Host → one guest. */
  sendTo(id: string, msg: M) {
    if (!this.closed) this.client.publish(topic(this.code, 'to', id), JSON.stringify({ msg }))
  }

  /** Leave. `goodbye` is sent first (a guest's "bye", the host's "closed"). */
  close(goodbye?: () => void) {
    if (this.closed) return
    goodbye?.()
    this.closed = true
    this.client.end(false)
  }
}
