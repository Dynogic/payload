import type React from 'react'

type ToastApi = {
  dismiss: (id: string) => unknown
  error: (message: React.ReactNode, options: { id: string }) => unknown
}

export type SubmitErrorToasts = {
  /** The id of a submit's first message, which its "Submitting..." toast shares. */
  firstId: string
  /** Starts a submit and returns the function that shows its errors. */
  forSubmit: () => (message: React.ReactNode) => void
}

/**
 * Fork #145: the error toasts of ONE form. However many submits fail, the messages of the last
 * one stand: each takes the place of the message the submit before showed there, and what that
 * submit had more of goes. Several errors of one submit still stand together.
 */
export const createSubmitErrorToasts = ({
  formId,
  toast,
}: {
  formId: string
  toast: ToastApi
}): SubmitErrorToasts => {
  const idAt = (index: number) => `form-submit-error-${formId}-${index}`
  // How many messages the last failed submit showed.
  let standing = 0

  return {
    firstId: idAt(0),
    forSubmit: () => {
      let shown = 0

      return (message) => {
        if (shown === 0) {
          for (let index = 1; index < standing; index += 1) {
            toast.dismiss(idAt(index))
          }
          standing = 0
        }

        toast.error(message, { id: idAt(shown) })
        shown += 1
        standing = Math.max(standing, shown)
      }
    },
  }
}
