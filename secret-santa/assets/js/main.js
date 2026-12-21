/*=============== ENVIRONMENT ===============*/
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

/*=============== SOUND (Web Audio, off by default) ===============*/
const soundToggle = document.getElementById('sound-toggle')
let soundOn = false
let audioCtx = null, musicGain = null, musicTimer = null, musicNodes = []
const MUSIC_BEAT = 0.34
const melody = [
  [329.63, 1], [329.63, 1], [329.63, 2],
  [329.63, 1], [329.63, 1], [329.63, 2],
  [329.63, 1], [392.00, 1], [261.63, 1.5], [293.66, 0.5], [329.63, 4],
  [349.23, 1], [349.23, 1], [349.23, 1.5], [349.23, 0.5], [349.23, 1], [329.63, 1], [329.63, 2],
  [329.63, 1], [293.66, 1], [293.66, 1], [329.63, 1], [293.66, 2], [392.00, 2]
]

function initAudio () {
  if (audioCtx) return audioCtx
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  audioCtx = new Ctx()
  return audioCtx
}

function tone (freq, start, duration, type, volume) {
  if (!soundOn || !audioCtx) return
  const osc = audioCtx.createOscillator()
  const gain = audioCtx.createGain()
  const t = audioCtx.currentTime + start
  osc.type = type || 'sine'
  osc.frequency.setValueAtTime(freq, t)
  gain.gain.setValueAtTime(0.0001, t)
  gain.gain.exponentialRampToValueAtTime(volume || 0.1, t + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
  osc.connect(gain).connect(audioCtx.destination)
  osc.start(t)
  osc.stop(t + duration + 0.05)
}

function playMusicLoop () {
  if (!soundOn || !audioCtx || !musicGain) return
  const t0 = audioCtx.currentTime + 0.15
  let t = 0
  melody.forEach(note => {
    const dur = note[1] * MUSIC_BEAT
    const osc = audioCtx.createOscillator()
    const gain = audioCtx.createGain()
    osc.type = 'triangle'
    osc.frequency.value = note[0]
    gain.gain.setValueAtTime(0.0001, t0 + t)
    gain.gain.exponentialRampToValueAtTime(0.05, t0 + t + 0.04)
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + t + dur * 0.9)
    osc.connect(gain).connect(musicGain)
    osc.start(t0 + t)
    osc.stop(t0 + t + dur)
    musicNodes.push(osc)
    t += dur
  })
  musicTimer = setTimeout(playMusicLoop, (t + 0.2) * 1000)
}

function stopMusic () {
  clearTimeout(musicTimer)
  musicTimer = null
  musicNodes.forEach(node => { try { node.stop() } catch (e) { /* already stopped */ } })
  musicNodes = []
  if (musicGain) {
    try { musicGain.disconnect() } catch (e) { /* already gone */ }
    musicGain = null
  }
}

function startMusic () {
  stopMusic()
  if (!soundOn || !audioCtx) return
  musicGain = audioCtx.createGain()
  musicGain.connect(audioCtx.destination)
  playMusicLoop()
}

function playChime (kind) {
  if (!soundOn || !audioCtx) return
  if (kind === 'gift') {
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, i * 0.09, 0.4, 'triangle', 0.12))
    tone(1568, 0.55, 0.5, 'sine', 0.08)
  } else if (kind === 'love') {
    tone(784, 0, 0.22, 'sine', 0.1)
    tone(1046.5, 0.12, 0.3, 'sine', 0.1)
  } else {
    tone(880, 0, 0.07, 'triangle', 0.07)
  }
}

function updateSoundUI () {
  if (!soundToggle) return
  soundToggle.setAttribute('aria-pressed', String(soundOn))
  soundToggle.setAttribute('aria-label', soundOn ? 'Turn sound off' : 'Turn sound on')
  soundToggle.title = soundOn ? 'Sound on' : 'Sound off'
  soundToggle.classList.toggle('is-on', soundOn)
  const icon = soundToggle.querySelector('i')
  if (icon) icon.className = soundOn ? 'ri-volume-up-line' : 'ri-volume-mute-line'
}

function setSound (on) {
  soundOn = on
  try { localStorage.setItem('santa-sound', soundOn ? 'on' : 'off') } catch (e) { /* private mode */ }
  updateSoundUI()
  if (on) {
    initAudio()
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume()
      startMusic()
      playChime('click')
    }
  } else {
    stopMusic()
  }
}

if (soundToggle) soundToggle.addEventListener('click', () => setSound(!soundOn))

let savedSound = 'off'
try { savedSound = localStorage.getItem('santa-sound') || 'off' } catch (e) { /* private mode */ }
soundOn = savedSound === 'on'
updateSoundUI()

if (soundOn) {
  const resumeSound = () => {
    window.removeEventListener('pointerdown', resumeSound)
    window.removeEventListener('keydown', resumeSound)
    if (!soundOn) return
    initAudio()
    if (audioCtx) {
      if (audioCtx.state === 'suspended') audioCtx.resume()
      startMusic()
    }
  }
  window.addEventListener('pointerdown', resumeSound)
  window.addEventListener('keydown', resumeSound)
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopMusic()
  } else if (soundOn && audioCtx && !musicTimer) {
    if (audioCtx.state === 'suspended') audioCtx.resume()
    startMusic()
  }
})

/*=============== CONFETTI BURST ===============*/
const confettiLayer = document.getElementById('confetti')
const confettiColors = ['#c62828', '#f2b33d', '#fff3e2', '#e85d75', '#2e7d5b']

function burst (count, origin, power) {
  if (reduceMotion || !confettiLayer) return
  const rect = origin
    ? origin.getBoundingClientRect()
    : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 0, height: 0 }
  const cx = rect.left + rect.width / 2
  const cy = rect.top + rect.height / 2
  const force = power || 1

  for (let i = 0; i < count; i++) {
    const bit = document.createElement('span')
    const isStar = i % 6 === 0
    const isRound = !isStar && i % 3 === 0
    bit.className = 'confetti__bit' + (isStar ? ' confetti__bit--star' : isRound ? ' confetti__bit--round' : '')
    const angle = Math.random() * Math.PI * 2
    const dist = (55 + Math.random() * 150) * force
    bit.style.background = isStar ? '#f2b33d' : confettiColors[i % confettiColors.length]
    bit.style.setProperty('--x', cx + 'px')
    bit.style.setProperty('--y', cy + 'px')
    bit.style.setProperty('--dx', Math.cos(angle) * dist + 'px')
    bit.style.setProperty('--dy', (Math.sin(angle) * dist + 70 * force) + 'px')
    bit.style.setProperty('--rot', (Math.random() * 540 - 270) + 'deg')
    bit.style.setProperty('--dur', (0.8 + Math.random() * 0.7) + 's')
    bit.style.setProperty('--delay', (Math.random() * 0.12) + 's')
    confettiLayer.appendChild(bit)
    setTimeout(() => bit.remove(), 1900)
  }
}

/*=============== PERSONAL NAME (?name=...) ===============*/
const nameParam = new URLSearchParams(window.location.search).get('name')
if (nameParam && nameParam.trim()) {
  const person = nameParam.replace(/\s+/g, ' ').trim().slice(0, 24)
  document.querySelectorAll('[data-title]').forEach(el => { el.textContent = person })
}

const yearEl = document.getElementById('year')
if (yearEl) yearEl.textContent = new Date().getFullYear()

/*=============== REVEAL ON SCROLL ===============*/
const revealEls = document.querySelectorAll('[data-reveal]')
if (reduceMotion || !('IntersectionObserver' in window)) {
  revealEls.forEach(el => el.classList.add('is-visible'))
} else {
  const revealObserver = new IntersectionObserver((entries, observer) => {
    entries.forEach(entry => {
      if (!entry.isIntersecting) return
      entry.target.classList.add('is-visible')
      observer.unobserve(entry.target)
    })
  }, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' })
  revealEls.forEach(el => revealObserver.observe(el))
}

/*=============== PROGRESS BAR & CHAPTER DOTS ===============*/
const progressBar = document.getElementById('progress-bar')
const dotLinks = document.querySelectorAll('.dots__link')
const chapters = document.querySelectorAll('main .chapter[id]')

function onScroll () {
  const doc = document.documentElement
  const max = doc.scrollHeight - window.innerHeight
  const ratio = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
  if (progressBar) progressBar.style.transform = 'scaleX(' + ratio + ')'

  const probe = window.scrollY + window.innerHeight * 0.45
  let current = ''
  chapters.forEach(section => {
    if (probe >= section.offsetTop && probe < section.offsetTop + section.offsetHeight) current = section.id
  })
  dotLinks.forEach(dot => dot.classList.toggle('is-active', dot.dataset.dot === current))
}

window.addEventListener('scroll', onScroll, { passive: true })
window.addEventListener('resize', onScroll)
onScroll()

/*=============== SNOW (opening chapter) ===============*/
const snowCanvas = document.getElementById('snow')
if (snowCanvas && !reduceMotion && snowCanvas.getContext) {
  const ctx = snowCanvas.getContext('2d')
  let flakes = [], snowW = 0, snowH = 0, snowVisible = true

  const resizeSnow = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    snowW = snowCanvas.clientWidth
    snowH = snowCanvas.clientHeight
    snowCanvas.width = Math.round(snowW * dpr)
    snowCanvas.height = Math.round(snowH * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const count = Math.max(22, Math.min(90, Math.round(snowW * snowH / 26000)))
    flakes = Array.from({ length: count }, () => ({
      x: Math.random() * snowW,
      y: Math.random() * snowH,
      r: 1 + Math.random() * 2.2,
      vy: 0.25 + Math.random() * 0.65,
      drift: 0.4 + Math.random() * 0.8,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.4 + Math.random() * 0.55
    }))
  }

  const drawSnow = () => {
    ctx.clearRect(0, 0, snowW, snowH)
    ctx.fillStyle = '#ffffff'
    flakes.forEach(f => {
      if (snowVisible) {
        f.y += f.vy
        f.phase += 0.008
        if (f.y - f.r > snowH) {
          f.y = -f.r * 2
          f.x = Math.random() * snowW
        }
        ctx.globalAlpha = f.alpha
        ctx.beginPath()
        ctx.arc(f.x + Math.sin(f.phase) * f.drift * 14, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
    })
    ctx.globalAlpha = 1
    requestAnimationFrame(drawSnow)
  }

  resizeSnow()
  drawSnow()
  window.addEventListener('resize', resizeSnow)
  window.addEventListener('load', resizeSnow)

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(entries => { snowVisible = entries[0].isIntersecting }, { threshold: 0.02 }).observe(snowCanvas)
  }
}

/*=============== THE LETTER (typed when visible) ===============*/
const letterBody = document.getElementById('letter-body')
const letterReplay = document.getElementById('letter-replay')
const letterCard = document.querySelector('.letter-card')
const letterText = letterBody ? letterBody.textContent.trim() : ''
let typeTimer = null

function typeLetter () {
  if (!letterBody) return
  clearInterval(typeTimer)
  if (reduceMotion) {
    letterBody.textContent = letterText
    return
  }
  letterBody.textContent = ''
  letterBody.classList.add('is-typing')
  let i = 0
  typeTimer = setInterval(() => {
    i++
    letterBody.textContent = letterText.slice(0, i)
    if (i >= letterText.length) {
      clearInterval(typeTimer)
      letterBody.classList.remove('is-typing')
    }
  }, 22)
}

if (letterBody) {
  if (reduceMotion || !('IntersectionObserver' in window)) {
    letterBody.textContent = letterText
  } else {
    letterBody.textContent = ''
    const letterObserver = new IntersectionObserver((entries, observer) => {
      if (!entries[0].isIntersecting) return
      observer.disconnect()
      typeLetter()
    }, { threshold: 0.45 })
    letterObserver.observe(letterCard || letterBody)
  }
  if (letterReplay) letterReplay.addEventListener('click', typeLetter)
}

/*=============== BOUQUET ===============*/
const bouquet = document.getElementById('bouquet')
if (bouquet) {
  bouquet.addEventListener('click', () => {
    burst(20, bouquet, 0.85)
    playChime('love')
  })
}

/*=============== SANTA'S GIFT (No / Open it!) ===============*/
const giftSection = document.getElementById('gift')
const noBtn = document.getElementById('gift-no')
const openBtn = document.getElementById('gift-open')
const giftReveal = document.getElementById('gift-reveal')
let giftOpen = false
let dodges = 0
let noScale = 1

function dodgeNo () {
  if (!noBtn || giftOpen) return
  dodges++
  if (dodges <= 5) {
    noScale *= 0.9
    const x = (Math.random() * 2 - 1) * 85
    const y = (Math.random() * 2 - 1) * 42
    noBtn.style.translate = x.toFixed(0) + 'px ' + y.toFixed(0) + 'px'
    noBtn.style.scale = noScale.toFixed(2)
    noBtn.style.opacity = String(Math.max(0.55, 1 - dodges * 0.07))
    playChime('click')
    if (dodges === 5) {
      noBtn.textContent = 'Okay, open it…'
      noBtn.style.translate = '0px 0px'
      noBtn.style.scale = '0.95'
      noBtn.style.opacity = '0.85'
    }
  } else {
    openGift()
  }
}

function openGift () {
  if (giftOpen || !giftSection) return
  giftOpen = true
  giftSection.classList.add('is-open')
  if (giftReveal) giftReveal.hidden = false
  burst(48, giftSection.querySelector('.giftbox') || giftSection, 1.4)
  playChime('gift')
  if (giftReveal) {
    setTimeout(() => {
      giftReveal.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'nearest' })
    }, 400)
  }
}

if (noBtn) {
  noBtn.addEventListener('click', dodgeNo)
  if (window.matchMedia('(hover: hover)').matches) {
    noBtn.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') dodgeNo()
    })
  }
}
if (openBtn) openBtn.addEventListener('click', openGift)

/*=============== MOMENTS GALLERY LIGHTBOX ===============*/
const momentButtons = Array.from(document.querySelectorAll('.moment'))
const lightbox = document.getElementById('lightbox')
const lbImg = document.getElementById('lightbox-img')
const lbCaption = document.getElementById('lightbox-caption')
const lbCount = document.getElementById('lightbox-count')
const lbClose = document.getElementById('lightbox-close')
const lbPrev = document.getElementById('lightbox-prev')
const lbNext = document.getElementById('lightbox-next')

const shots = momentButtons.map(btn => {
  const img = btn.querySelector('img')
  return {
    full: btn.dataset.full,
    caption: btn.dataset.caption || '',
    alt: img ? img.alt : ''
  }
})

let lbIndex = 0
let lbOpen = false
let lbLastFocus = null

function showShot (index) {
  if (!shots.length || !lbImg) return
  lbIndex = (index + shots.length) % shots.length
  const shot = shots[lbIndex]
  lbImg.src = shot.full
  lbImg.alt = shot.alt
  if (lbCaption) lbCaption.textContent = shot.caption
  if (lbCount) lbCount.textContent = (lbIndex + 1) + ' / ' + shots.length
  ;[1].forEach(step => {
    const neighbour = shots[(lbIndex + step + shots.length) % shots.length]
    const preload = new Image()
    preload.src = neighbour.full
  })
}

function openLightbox (index) {
  if (!lightbox || lbOpen) return
  lbOpen = true
  lbLastFocus = document.activeElement
  showShot(index)
  lightbox.classList.add('is-open')
  lightbox.setAttribute('aria-hidden', 'false')
  document.body.classList.add('is-locked')
  if (lbClose) lbClose.focus()
}

function closeLightbox () {
  if (!lbOpen) return
  lbOpen = false
  lightbox.classList.remove('is-open')
  lightbox.setAttribute('aria-hidden', 'true')
  document.body.classList.remove('is-locked')
  if (lbLastFocus && lbLastFocus.focus) lbLastFocus.focus()
}

momentButtons.forEach((btn, i) => {
  btn.addEventListener('click', () => openLightbox(i))
})
if (lbClose) lbClose.addEventListener('click', closeLightbox)
if (lbPrev) lbPrev.addEventListener('click', () => showShot(lbIndex - 1))
if (lbNext) lbNext.addEventListener('click', () => showShot(lbIndex + 1))
if (lightbox) {
  lightbox.addEventListener('click', e => {
    if (e.target === lightbox) closeLightbox()
  })
}

document.addEventListener('keydown', e => {
  if (!lbOpen) return
  if (e.key === 'Escape') closeLightbox()
  else if (e.key === 'ArrowLeft') showShot(lbIndex - 1)
  else if (e.key === 'ArrowRight') showShot(lbIndex + 1)
})

let touchStartX = null
if (lightbox) {
  lightbox.addEventListener('touchstart', e => {
    touchStartX = e.changedTouches[0].clientX
  }, { passive: true })
  lightbox.addEventListener('touchend', e => {
    if (touchStartX === null) return
    const dx = e.changedTouches[0].clientX - touchStartX
    touchStartX = null
    if (Math.abs(dx) < 45) return
    showShot(dx < 0 ? lbIndex + 1 : lbIndex - 1)
  }, { passive: true })
}

/*=============== FINALE CONFETTI ===============*/
const finaleSection = document.getElementById('finale')
if (finaleSection && !reduceMotion && 'IntersectionObserver' in window) {
  const finaleCard = finaleSection.querySelector('.finale__card')
  const finaleObserver = new IntersectionObserver((entries, observer) => {
    if (!entries[0].isIntersecting) return
    observer.disconnect()
    setTimeout(() => {
      burst(26, finaleCard, 1.5)
      burst(16, finaleSection.querySelector('.gnome') || finaleCard, 1)
    }, 450)
  }, { threshold: 0.4 })
  finaleObserver.observe(finaleSection)
}

/*=============== COPY LINK ===============*/
const copyBtn = document.getElementById('copy-link')
if (copyBtn) {
  const copyLabel = copyBtn.querySelector('span')
  copyBtn.addEventListener('click', async () => {
    const url = window.location.href
    try {
      await navigator.clipboard.writeText(url)
    } catch (e) {
      window.prompt('Copy this link:', url)
      return
    }
    if (copyLabel) {
      copyLabel.textContent = 'Link copied!'
      setTimeout(() => { copyLabel.textContent = 'Copy link' }, 2000)
    }
    playChime('click')
  })
}
