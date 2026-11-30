import { ref } from 'vue'
import { useToast } from '@nuxt/ui/composables'
import { unlockStudy } from '@/api/studyReview'
import { getErrorMessage } from '@/api/errors'
import type { StudyReview } from '@/api/types'
import { useConfirm } from '@/composables/useConfirm'

// A study that passed its quality check has its data locked. To change the
// data, its laboratory starts a new version, which has to pass the quality
// check before it replaces the published one - so say so first.
export function useUnlockStudy() {
  const confirm = useConfirm()
  const toast = useToast()
  const unlocking = ref(false)

  function requestUnlock(studyId: string, onUnlocked: (review: StudyReview) => void) {
    confirm.require({
      header: 'Start a new version?',
      message:
        'Changing the data of this study needs a new quality check. The checked version stays ' +
        'published and available for download in the meantime; your changes only go public once ' +
        'you resubmit the study and it passes the quality check again.',
      acceptLabel: 'Start new version',
      rejectLabel: 'Cancel',
      acceptColor: 'warning',
      accept: async () => {
        unlocking.value = true
        try {
          const review = await unlockStudy(studyId)
          toast.add({
            title: 'New version started',
            description: 'Resubmit the study for quality check once your changes are done.',
            color: 'warning',
          })
          onUnlocked(review)
        } catch (err) {
          toast.add({ title: getErrorMessage(err, 'Could not start a new version.'), color: 'error' })
        } finally {
          unlocking.value = false
        }
      },
    })
  }

  return { unlocking, requestUnlock }
}
