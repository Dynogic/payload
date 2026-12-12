/**
 * FORK (#138): the medium button stays 32px tall on a phone.
 *
 * Upstream's `.btn--size-medium` takes its whole height from `--base` (padding
 * 0.2 x base each side, line height 1.1 x base, a 1px border each side), and
 * `--base` follows the root font size: 32px at the 13px root, 29.7px at
 * mid-break's 12px root, beside a consumer's 32px controls. This compiles the
 * real stylesheet and works out the medium button's height at both roots.
 */
import { createRequire } from 'node:module'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
// `sass` and `postcss` are not direct dependencies of @payloadcms/ui; borrow
// the build's own copies.
const fromBuild = createRequire(require.resolve('esbuild-sass-plugin'))
const sass = fromBuild('sass') as typeof import('sass')
const postcss = fromBuild('postcss') as typeof import('postcss')

const Dir = path.dirname(fileURLToPath(import.meta.url))
const Css = sass.compile(path.join(Dir, 'index.scss'), {
  loadPaths: [path.join(Dir, '../../scss')],
}).css

/** Every declaration on a selector outside any media query, last one wins. */
function declsOf(selector: string): Record<string, string> {
  const out: Record<string, string> = {}
  postcss.parse(Css).walkRules((rule) => {
    if (rule.parent?.type === 'atrule' && (rule.parent as any).name === 'media') {
      return
    }
    if (!rule.selectors.includes(selector)) {
      return
    }
    rule.walkDecls((decl) => {
      out[decl.prop] = decl.value
    })
  })
  return out
}

/** Evaluates a length expression (calc / max / var) to px for one root size. */
function px(expr: string, vars: Record<string, string>, rootPx: number): number {
  let js = expr
  for (let i = 0; i < 5 && js.includes('var('); i++) {
    js = js.replace(/var\((--[\w-]+)\)/g, (_, name: string) => {
      if (name === '--base') {
        return String((20 / 13) * rootPx)
      }
      if (!(name in vars)) {
        throw new Error(`unknown ${name}`)
      }
      return `(${vars[name]})`
    })
  }
  js = js
    .replace(/\bcalc\(/g, '(')
    .replace(/\bmax\(/g, 'Math.max(')
    .replace(/\bmin\(/g, 'Math.min(')
    .replace(/(\d)px\b/g, '$1')
  if (!/^[\d\s.+\-*/(),Mathmaxin]*$/.test(js)) {
    throw new Error(`cannot evaluate ${expr} → ${js}`)
  }
  return Function(`return (${js})`)() as number
}

function mediumHeight(rootPx: number): number {
  const vars = { ...declsOf('.btn'), ...declsOf('.btn--size-medium') }
  const pad = (side: 'end' | 'start') => px(vars[`--btn-padding-block-${side}`]!, vars, rootPx)
  const lineHeight = px(vars['--btn-line-height']!, vars, rootPx)
  const border = 2
  return pad('start') + lineHeight + pad('end') + border
}

describe('Button stylesheet: the medium button is 32px at every root size (#138)', () => {
  it('is 32px at the desktop root (13px), as upstream draws it', () => {
    expect(mediumHeight(13)).toBeCloseTo(32, 5)
  })

  it("is 32px at mid-break's phone root (12px), where upstream drew 29.7px", () => {
    expect(mediumHeight(12)).toBeCloseTo(32, 5)
  })

  it('never pads less than upstream when the root grows', () => {
    const vars = { ...declsOf('.btn'), ...declsOf('.btn--size-medium') }
    const pad = px(vars['--btn-padding-block-start']!, vars, 16)
    expect(pad).toBeCloseTo((20 / 13) * 16 * 0.2, 5)
  })
})
