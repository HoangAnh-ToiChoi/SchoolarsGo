import { useState } from 'react';
import { SparklesIcon } from '@heroicons/react/20/solid';

import { useUpdateProfile } from '~/hooks/useProfile';
import { Button } from '~/components/ui/button';
import { cn } from '~/utils/cn';
import CompletionBar from '~/pages/profile/components/completionBar';
import CvAutofillDialog from '~/pages/profile/components/cvAutofillDialog';
import ProfileFieldGroup from '~/pages/profile/components/profileFieldGroup';
import { PERSONAL_FIELDS, STUDY_GOAL_FIELDS, FUTURE_SIGNAL_FIELDS, FAST_FILL_SLOT, CONTROL_CLASS } from '~/pages/profile/constants';
import { validateGPA, validateBirthYear, standardizeGoals, toProfilePayload } from '~/pages/profile/helpers';
import { useCvAutofill } from '~/pages/profile/hooks';
import { getProfileCompletion } from '~/utils/profileCompletion';

export default function ProfileForm({ profile = {} }) {
  const updateProfile = useUpdateProfile();
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const clearAppliedKeys = (keys) => {
    setForm((prev) => {
      const next = { ...prev };
      keys.forEach((k) => delete next[k]);
      return next;
    });
  };
  const cvAutofill = useCvAutofill(clearAppliedKeys);

  const currentProfile = { ...profile, ...form };
  // Tính trên cả phần đang gõ dở để thanh tiến độ đổi ngay khi điền
  const { percent, missingLabels } = getProfileCompletion(currentProfile);

  const handleFieldChange = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: '' }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};
    const gpaVal = form.gpa !== undefined ? form.gpa : profile.gpa;
    if (gpaVal !== undefined && gpaVal !== '') {
      const gpaErr = validateGPA(gpaVal);
      if (gpaErr) newErrors.gpa = gpaErr;
    }
    const birthYearErr = validateBirthYear(form.birth_year, new Date().getFullYear());
    if (birthYearErr) newErrors.birth_year = birthYearErr;
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});
    updateProfile.mutate(toProfilePayload({ ...standardizeGoals(profile), ...form }));
  };

  return (
    <>
      <form
        onSubmit={handleSubmit}
        className="space-y-8 rounded-tile border border-line bg-surface p-6 shadow-tile sm:p-8"
      >
        <CompletionBar percent={percent} missingLabels={missingLabels} />

        <ProfileFieldGroup
          id="profile-personal"
          title="Thông tin cá nhân"
          note="CV có thể điền giúp một phần (GPA, năm sinh). Bạn kiểm tra và sửa lại được."
          action={
            <Button type="button" variant="outline" size="sm" onClick={cvAutofill.open} className="gap-1.5">
              <SparklesIcon className="size-4 text-brand-600" aria-hidden="true" />
              <span>{FAST_FILL_SLOT.label}</span>
            </Button>
          }
          fields={PERSONAL_FIELDS}
          values={currentProfile}
          errors={errors}
          onChange={handleFieldChange}
        >
          {/* Future Signal Slots */}
          {FUTURE_SIGNAL_FIELDS.map((slot) => (
            <div key={slot.key} className={cn('flex flex-col gap-1.5 opacity-60', slot.colSpan === 2 && 'md:col-span-2')}>
              <div className="flex items-center justify-between">
                <label htmlFor={`slot-${slot.key}`} className="text-xs font-semibold text-fg-soft">
                  {slot.label}
                </label>
                <span className="text-micro text-fg-muted">Sắp ra mắt</span>
              </div>
              <input
                id={`slot-${slot.key}`}
                type={slot.type}
                disabled
                placeholder={slot.placeholder}
                className={CONTROL_CLASS}
              />
            </div>
          ))}
        </ProfileFieldGroup>

        <ProfileFieldGroup
          id="profile-goal"
          title="Mong muốn du học"
          note="Phần này bạn tự chọn, CV không điền giúp. Quốc gia, bậc học và ngành học được dùng để gợi ý học bổng cho bạn."
          fields={STUDY_GOAL_FIELDS}
          values={currentProfile}
          errors={errors}
          onChange={handleFieldChange}
        />

        <Button type="submit" loading={updateProfile.isPending}>
          {updateProfile.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
        </Button>
      </form>
      <CvAutofillDialog controller={cvAutofill} />
    </>
  );
}
