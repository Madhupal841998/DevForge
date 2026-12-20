const blockedElements = 'script, style, iframe, object, embed, form, input, select, textarea, link, meta'

export default function sanitizeMarkup(markup = '') {
  const document = new DOMParser().parseFromString(markup, 'text/html')
  document.body.querySelectorAll(blockedElements).forEach((element) => element.remove())
  document.body.querySelectorAll('.qz').forEach((element) => element.remove())
  document.body.querySelectorAll('*').forEach((element) => {
    [...element.attributes].forEach((attribute) => {
      const name = attribute.name.toLowerCase()
      const value = attribute.value.trim().toLowerCase()
      if (name.startsWith('on') || name === 'style' || name === 'srcdoc') element.removeAttribute(attribute.name)
      if ((name === 'href' || name === 'src' || name === 'xlink:href') && value.startsWith('javascript:')) {
        element.removeAttribute(attribute.name)
      }
    })
  })
  document.body.querySelectorAll('button').forEach((button) => {
    if (!button.hasAttribute('data-q') && !button.hasAttribute('data-s')) button.remove()
  })
  return document.body.innerHTML
}
