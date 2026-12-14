import { describe, expect, it, vi } from 'vitest'

import { formElementProps } from './formElementProps.js'

/**
 * Fork change #143 — a Form rendered as another element (`el="div"`) takes no
 * submit handler, so a real `<form>` nested inside it no longer submits into
 * the Payload Form (and re-runs its validation) through the bubbling submit.
 */

describe('formElementProps', () => {
  it('gives a <form> its submit handler and form attributes', () => {
    const onSubmit = vi.fn()
    const props = formElementProps({ action: '/api/x', el: undefined, method: 'POST', onSubmit })

    expect(props).toEqual({ action: '/api/x', method: 'POST', noValidate: true, onSubmit })
  })

  it('treats el="form" as a <form>', () => {
    const onSubmit = vi.fn()
    const props = formElementProps({ action: undefined, el: 'form', method: undefined, onSubmit })

    expect(props.onSubmit).toBe(onSubmit)
    expect(props.noValidate).toBe(true)
  })

  it('never hands a function action to the element', () => {
    const props = formElementProps({
      action: () => {},
      el: undefined,
      method: undefined,
      onSubmit: vi.fn(),
    })

    expect(props.action).toBeUndefined()
  })

  it('gives a div Form no submit handler and no form-only attributes', () => {
    const props = formElementProps({
      action: '/api/x',
      el: 'div',
      method: 'POST',
      onSubmit: vi.fn(),
    })

    expect(props).toEqual({})
    expect('onSubmit' in props).toBe(false)
  })

  it('gives any other element none either', () => {
    expect(
      formElementProps({ action: undefined, el: 'section', method: undefined, onSubmit: vi.fn() }),
    ).toEqual({})
  })
})
