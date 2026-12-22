// After a deploy: tell the search engines that share IndexNow (Bing, Yandex,
// Seznam, Naver …; DuckDuckGo, Ecosia and Copilot use Bing's index) which pages
// changed. Google does not take part; it reads the sitemap on its own.
// The key only proves that whoever sends the list can put a file on the site –
// it is public by design (public/<key>.txt).
const HOST = 'unicodemaxxer.com'
const KEY = 'e4d3757548f912a1166f651d8c3d41d5'
const DAYS = 2

const xml = await (await fetch(`https://${HOST}/sitemap.xml`)).text()
const since = new Date(Date.now() - DAYS * 86400e3).toISOString().slice(0, 10)
const urls = [...xml.matchAll(/<url><loc>([^<]+)<\/loc>.*?(?:<lastmod>([^<]+)<\/lastmod>)?<\/url>/g)]
  .filter(([, , date]) => date && date >= since)
  .map(([, url]) => url)

if (!urls.length) console.log('indexnow: nothing changed')
else {
  const r = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'content-type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls }),
  })
  console.log(`indexnow: ${urls.length} addresses, ${r.status} ${r.statusText}`)
  if (!r.ok) process.exitCode = 1
}
