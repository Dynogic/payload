import type React from 'react'

/**
 * FORK (#143): a Form that is not a `<form>` takes no submit handler.
 *
 * `el` lets a Form render as another element (a `div` for a sub-form inside a
 * document form, or a page that draws its own `<form>`s). Upstream still gave
 * that element the form's `onSubmit` (and `action`, `method`, `noValidate`),
 * and React's submit event bubbles: a real `<form>` nested inside the `div`
 * submitted INTO the Payload Form, whose submit validated every field again
 * and rebuilt the form state, wiping an error the page had just put on a
 * field. Only a `<form>` element can be submitted, so only a `<form>` gets the
 * form-only attributes; a `div` Form is submitted only by calling `submit()`.
 */
export function formElementProps(args: {
  action: ((formData: FormData) => Promise<void> | void) | string | undefined
  el: string | undefined
  method: string | undefined
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void
}): {
  action?: string
  method?: string
  noValidate?: boolean
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void
} {
  const { action, el, method, onSubmit } = args

  if (el && el !== 'form') {
    return {}
  }

  return {
    action: typeof action === 'function' ? void action : action,
    method,
    noValidate: true,
    onSubmit,
  }
}
