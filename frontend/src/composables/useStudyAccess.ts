import { computed, inject, provide, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { Study, StudyVersion, User } from '@/api/types'

type StudyOwner = Pick<Study, 'laboratoryId' | 'laboratory' | 'reviewStatus'>

function isMember(study: StudyOwner, user: User) {
  return !!user.laboratoryId && study.laboratoryId === user.laboratoryId
}

// Admins with "Edit data of all laboratories" may work on a laboratory's
// studies unless the laboratory has switched that off.
function actsForLaboratory(study: StudyOwner, user: User) {
  return (
    !!user.permissions?.includes('laboratories.edit_all_data') &&
    study.laboratory?.allowAdminDataEntry !== false
  )
}

// A study can be viewed by anyone it is visible to, but only members of the
// laboratory that owns it - or admins acting for it - may change it. Mirrors
// backend app/core/permissions.py. Ignores the lock (see isStudyLocked).
export function canEditStudy(
  study: StudyOwner | null | undefined,
  user: User | null | undefined,
): boolean {
  if (!study || !user) return false
  return isMember(study, user) || actsForLaboratory(study, user)
}

// A study that passed its quality check is locked: neither the study nor its
// data can be changed until its laboratory unlocks it, which withdraws the
// quality check. Mirrors is_locked in backend app/core/permissions.py.
export function isStudyLocked(study: Pick<Study, 'reviewStatus'> | null | undefined): boolean {
  return study?.reviewStatus === 'passed'
}

// Adding and changing a study's data (scenarios, samples, results, ...)
// additionally needs the "Enter study data" permission for members, and the
// study must not be locked.
export function canEnterStudyData(
  study: StudyOwner | null | undefined,
  user: User | null | undefined,
): boolean {
  if (!study || !user || isStudyLocked(study)) return false
  if (isMember(study, user) && !!user.permissions?.includes('data.enter')) return true
  return actsForLaboratory(study, user)
}

const studyVersionKey: InjectionKey<Ref<StudyVersion> | ComputedRef<StudyVersion>> =
  Symbol('studyVersion')

// Called by the study page when it shows the published version, so the
// planning and data-entry components below it load that version.
export function provideStudyVersion(version: Ref<StudyVersion> | ComputedRef<StudyVersion>) {
  provide(studyVersionKey, version)
}

export function useStudyVersion(): ComputedRef<StudyVersion> {
  const version = inject(studyVersionKey, null)
  return computed(() => version?.value ?? 'current')
}

const studyReadOnlyKey: InjectionKey<Ref<boolean> | ComputedRef<boolean>> = Symbol('studyReadOnly')

// Called by the study page so the planning and data-entry components below
// it can hide their add/edit/delete controls.
export function provideStudyReadOnly(readOnly: Ref<boolean> | ComputedRef<boolean>) {
  provide(studyReadOnlyKey, readOnly)
}

// `true` when the user may not change the surrounding study's data. Outside
// a study page nothing is provided and components stay editable.
export function useStudyReadOnly(): ComputedRef<boolean> {
  const readOnly = inject(studyReadOnlyKey, null)
  return computed(() => !!readOnly?.value)
}

const studyLaboratoryKey: InjectionKey<Ref<string | null> | ComputedRef<string | null>> =
  Symbol('studyLaboratory')

// Called by the study page so the data-entry components below it offer the
// methods of the study's laboratory - which isn't the user's own when an
// admin enters a study on a laboratory's behalf.
export function provideStudyLaboratory(laboratoryId: Ref<string | null> | ComputedRef<string | null>) {
  provide(studyLaboratoryKey, laboratoryId)
}

// The surrounding study's laboratory; `null` outside a study page.
export function useStudyLaboratory(): ComputedRef<string | null> {
  const laboratoryId = inject(studyLaboratoryKey, null)
  return computed(() => laboratoryId?.value ?? null)
}
