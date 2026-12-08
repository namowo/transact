import { useOverlay } from '@nuxt/ui/composables'
import ConfirmModal from '@/components/ui/ConfirmModal.vue'

export interface ConfirmRequireOptions {
  message: string
  header?: string
  acceptLabel?: string
  rejectLabel?: string
  acceptColor?: 'primary' | 'secondary' | 'success' | 'info' | 'warning' | 'error' | 'neutral'
  accept?: () => void
  reject?: () => void
}

export function useConfirm() {
  const overlay = useOverlay()
  const modal = overlay.create(ConfirmModal)

  function require(options: ConfirmRequireOptions) {
    modal
      .open({
        title: options.header,
        message: options.message,
        confirmLabel: options.acceptLabel,
        cancelLabel: options.rejectLabel,
        confirmColor: options.acceptColor,
      })
      .result.then((confirmed) => {
        if (confirmed) {
          options.accept?.()
        } else {
          options.reject?.()
        }
      })
  }

  // The same modal as a promise: true when confirmed. A replacement for the
  // browser's window.confirm in async handlers.
  async function ask(options: Omit<ConfirmRequireOptions, 'accept' | 'reject'>) {
    const confirmed = await modal.open({
      title: options.header,
      message: options.message,
      confirmLabel: options.acceptLabel,
      cancelLabel: options.rejectLabel,
      confirmColor: options.acceptColor,
    }).result
    return !!confirmed
  }

  // Asks before deleting something, with the usual wording and colors.
  function askDelete(what: string, header = 'Delete') {
    return ask({
      header,
      message: `Delete ${what}? This cannot be undone.`,
      acceptLabel: 'Delete',
      acceptColor: 'error',
      rejectLabel: 'Cancel',
    })
  }

  return { require, ask, askDelete }
}
