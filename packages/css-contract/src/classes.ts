import type { ChildNode, Container, Root, Rule } from 'postcss'
import selectorParser from 'postcss-selector-parser'

export interface ClassInfo {
  name: string
  offset: number
  /** data 属性 → 取りうる値。`[data-open]` のように値がなければ空文字。 */
  variants: Map<string, Set<string>>
}

const grouping = new Set([':is', ':where', ':not'])

/** class 名と、class に付いた `[data-*]` を集める。 */
export function collectClasses(root: Root): Map<string, ClassInfo> {
  const classes = new Map<string, ClassInfo>()

  function visitRule(rule: Rule, parents: string[]): string[] {
    const raw = rule.raws.selector?.raw ?? rule.selector
    const start = rule.source?.start?.offset ?? 0
    const subjects = new Set<string>()

    function visitSelector(selector: selectorParser.Selector, outer: string[]): string[] {
      // `&` を書かない入れ子は子孫セレクタなので、親の class は引き継がない。
      let current = outer
      selector.each((node) => {
        switch (node.type) {
          case 'combinator':
            current = []
            break
          case 'nesting':
            current = [...current, ...parents]
            break
          case 'class': {
            if (!classes.has(node.value)) {
              classes.set(node.value, {
                name: node.value,
                offset: start + node.sourceIndex + 1,
                variants: new Map()
              })
            }
            current = [...current, node.value]
            break
          }
          case 'attribute': {
            if (!node.attribute.startsWith('data-')) break
            if (node.operator && node.operator !== '=') break
            for (const name of current) {
              const variants = classes.get(name)?.variants
              const values = variants?.get(node.attribute) ?? new Set()
              values.add(node.value ?? '')
              variants?.set(node.attribute, values)
            }
            break
          }
          case 'pseudo':
            if (node.value === ':global') break
            for (const inner of node.nodes) {
              visitSelector(inner, grouping.has(node.value) ? current : [])
            }
        }
      })
      return current
    }

    selectorParser((selectors) => {
      selectors.each((selector) => {
        for (const name of visitSelector(selector, [])) subjects.add(name)
      })
    }).processSync(raw)
    return [...subjects]
  }

  function visit(container: Container<ChildNode>, parents: string[]): void {
    container.each((node) => {
      if (node.type === 'rule') visit(node, visitRule(node, parents))
      else if (node.type === 'atrule' && node.nodes && !/keyframes$/i.test(node.name)) {
        visit(node as Container<ChildNode>, parents)
      }
    })
  }

  visit(root, [])
  return classes
}
