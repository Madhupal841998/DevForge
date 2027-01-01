import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

test('index includes crawl and AI discovery metadata', () => {
  const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  assert.match(html, /<meta name="description"/)
  assert.match(html, /<meta name="robots" content="index, follow/)
  assert.match(html, /<link rel="canonical"/)
  assert.match(html, /application\/ld\+json/)
  assert.match(html, /<noscript/)
  assert.match(html, /href="\/roadmap"/)
})

test('robots and sitemap expose public learning routes', () => {
  const robots = fs.readFileSync(new URL('../public/robots.txt', import.meta.url), 'utf8')
  const sitemap = fs.readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8')
  assert.match(robots, /Sitemap:/)
  assert.match(sitemap, /\/roadmap<\/loc>/)
  assert.match(sitemap, /\/coding<\/loc>/)
  assert.match(sitemap, /\/mysql<\/loc>/)
})
