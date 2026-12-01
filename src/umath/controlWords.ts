// Control words as Word's equation editor knows them (Math AutoCorrect).
// Typing \alpha in a Word equation turns it into α. Covers Word's list of
// symbol control words; structures Word has that are off-syllabus (matrices,
// boxes, braces over things) are left out.

export const CONTROL_WORDS: Record<string, string> = {
  // greek, lower
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ϵ', varepsilon: 'ε',
  zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
  lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', rho: 'ρ', sigma: 'σ',
  tau: 'τ', upsilon: 'υ', phi: 'ϕ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
  // greek, upper
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
  Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',

  // relations / operators
  pm: '±', mp: '∓', times: '×', div: '÷', cdot: '⋅', ast: '∗',
  le: '≤', ge: '≥', leq: '≤', geq: '≥', ne: '≠', neq: '≠',
  approx: '≈', equiv: '≡', sim: '∼', propto: '∝', ll: '≪', gg: '≫',
  in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
  cup: '∪', cap: '∩', setminus: '∖', emptyset: '∅',
  forall: '∀', exists: '∃', neg: '¬', wedge: '∧', vee: '∨',
  to: '→', rightarrow: '→', leftarrow: '←', Rightarrow: '⇒', Leftarrow: '⇐',
  Leftrightarrow: '⇔', leftrightarrow: '↔', iff: '⟺', mid: '∣',
  cdots: '⋯', ldots: '…', dots: '…', vdots: '⋮', ddots: '⋱',

  // symbols
  infty: '∞', partial: '∂', nabla: '∇', ell: 'ℓ', degree: '°',
  langle: '⟨', rangle: '⟩',

  // big operators
  sum: '∑', prod: '∏', coprod: '∐', int: '∫', iint: '∬', iiint: '∭', oint: '∮',
  bigcup: '⋃', bigcap: '⋂',

  // roots
  sqrt: '√', cbrt: '∛', qdrt: '∜',

  // structure
  of: '▒', naryand: '▒', atop: '¦',

  // the rest of Word's Math AutoCorrect symbols, so whatever works in Word works here
  aleph: 'ℵ', beth: 'ℶ', gimel: 'ℷ', daleth: 'ℸ', hbar: 'ℏ', imath: 'ı', jmath: 'ȷ', wp: '℘',
  Re: 'ℜ', Im: 'ℑ', inc: '∆', angle: '∠', varpi: 'ϖ', varrho: 'ϱ', varsigma: 'ς',
  dd: 'ⅆ', Dd: 'ⅅ', ee: 'ⅇ', ii: 'ⅈ', jj: 'ⅉ',
  prime: '′', pprime: '″', ppprime: '‴', pppprime: '⁗',
  because: '∵', therefore: '∴', ratio: '∶', bot: '⊥', top: '⊤', perp: '⊥',
  asymp: '≍', cong: '≅', doteq: '≐', simeq: '≃', prec: '≺', preceq: '⪯', succ: '≻', succeq: '⪰',
  ni: '∋', superset: '⊃', superseteq: '⊇', sqsubseteq: '⊑', sqsuperseteq: '⊒', sqcap: '⊓', sqcup: '⊔',
  parallel: '∥', norm: '‖', Vert: '‖', vert: '|', vbar: '│',
  vdash: '⊢', dashv: '⊣', models: '⊨', bowtie: '⋈', wr: '≀',
  circ: '∘', bullet: '∙', star: '⋆', diamond: '⋄', uplus: '⊎',
  oplus: '⊕', ominus: '⊖', otimes: '⊗', oslash: '⊘', odot: '⊙', amalg: '∐',
  bigodot: '⨀', bigoplus: '⨁', bigotimes: '⨂', bigsqcup: '⨆', biguplus: '⨄', bigvee: '⋁', bigwedge: '⋀',
  oiint: '∯', oiiint: '∰', coint: '∲', aoint: '∳',
  gets: '←', uparrow: '↑', downarrow: '↓', Uparrow: '⇑', Downarrow: '⇓', updownarrow: '↕', Updownarrow: '⇕',
  longleftarrow: '⟵', longrightarrow: '⟶', longleftrightarrow: '⟷',
  Longleftarrow: '⟸', Longrightarrow: '⟹', Longleftrightarrow: '⟺',
  hookleftarrow: '↩', hookrightarrow: '↪', leftharpoonup: '↼', leftharpoondown: '↽',
  rightharpoonup: '⇀', rightharpoondown: '⇁', lrhar: '⇋', rlhar: '⇌',
  nearrow: '↗', nwarrow: '↖', searrow: '↘', swarrow: '↙', rddots: '⋰',
  lceil: '⌈', rceil: '⌉', lfloor: '⌊', rfloor: '⌋', lbrace: '{', rbrace: '}', lbrack: '[', rbrack: ']',
  bra: '⟨', ket: '⟩',
  clubsuit: '♣', diamondsuit: '♢', heartsuit: '♡', spadesuit: '♠',

  // accents (combining, they go AFTER the letter: x\bar → x̄)
  // \overline x (before the letter, like Word) puts the same bar over it
  overline: '¯', overbar: '¯',
  bar: '̅', hat: '̂', tilde: '̃', dot: '̇', ddot: '̈',
  vec: '⃗', acute: '́', grave: '̀', check: '̌', breve: '̆',
}

// Word also autocorrects a few plain-ASCII sequences inside equations.
export const ASCII_AUTOCORRECT: [string, string][] = [
  ['<=', '≤'],
  ['>=', '≥'],
  ['+-', '±'],
  ['-+', '∓'],
  ['->', '→'],
  ['...', '…'],
]
