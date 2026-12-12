// Initialised in the document head so that the first paint uses the right language.
declare const languageKey: string

export let english = document.documentElement.lang === 'en'
const listeners: (() => void)[] = []

export function onLanguageChange(update: () => void) {
  listeners.push(update)
  update()
}

const buttons = document.querySelectorAll<HTMLButtonElement>('.language button')
for (const button of buttons) {
  button.addEventListener('click', () => {
    document.documentElement.lang = button.lang
    english = button.lang === 'en'
    try { localStorage.setItem(languageKey, button.lang) } catch { /* Storage is optional. */ }
    for (const update of listeners) update()
  })
}

const title = document.querySelector('title')!
const shareTitle = document.querySelector<HTMLMetaElement>('meta[property="og:title"]')!
const description = document.querySelector<HTMLMetaElement>('meta[name=description]')!
const imageAlt = document.querySelector<HTMLMetaElement>('meta[property="og:image:alt"]')!
const canvas = document.querySelector('canvas')!
const polish = { title: shareTitle.content, description: description.content, alt: imageAlt.content, canvas: canvas.ariaLabel }

onLanguageChange(() => {
  for (const button of buttons) button.ariaPressed = String(button.lang === document.documentElement.lang)

  document.title = english ? title.dataset.en! : polish.title
  description.content = english
    ? 'Raise the Tatras to unveil a virtual memorial to the couriers who carried messages and guided people across the mountains during the Second World War.'
    : polish.description
  imageAlt.content = english ? 'To the Tatra Couriers. Skis and the Polish flag against the backdrop of Giewont.' : polish.alt
  shareTitle.content = document.title
  document.querySelector<HTMLMetaElement>('meta[property="og:description"]')!.content = description.content
  document.querySelector<HTMLMetaElement>('meta[property="og:locale"]')!.content = english ? 'en_GB' : 'pl_PL'

  canvas.ariaLabel = english
    ? 'Giewont, skis and the Polish flag. Use the arrow keys to rotate, plus and minus to zoom, and Home to reset the view.'
    : polish.canvas
  document.querySelector('nav')!.ariaLabel = english ? 'About the memorial' : 'O pomniku'
  document.querySelector('.language')!.ariaLabel = english ? 'Language' : 'Język'
  document.querySelector('dialog button')!.ariaLabel = english ? 'Close' : 'Zamknij'
  document.querySelector('.view')!.ariaLabel = english ? 'View' : 'Widok'

  function label(selector: string, text: string, key = '') {
    const button = document.querySelector<HTMLButtonElement>(selector)!
    button.ariaLabel = text
    button.title = text + key
  }
  label('#story', english ? 'The couriers' : 'O kurierach')
  label('#out', english ? 'Zoom out' : 'Oddal', ' (−)')
  label('#in', english ? 'Zoom in' : 'Przybliż', ' (+)')
  label('#reset', english ? 'Reset view' : 'Przywróć widok', ' (Home)')
})
