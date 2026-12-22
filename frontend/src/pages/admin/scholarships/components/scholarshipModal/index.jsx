import { Button } from '~/components/ui/button';
import { DialogFooter } from '~/components/ui/dialog';
import ModalFrame from '~/pages/admin/scholarships/components/modalFrame';
import ScholarshipFormFields from '~/pages/admin/scholarships/components/scholarshipFormFields';
import { MODAL_TITLES } from '~/pages/admin/scholarships/constants';
import { getSaveLabel } from '~/pages/admin/scholarships/helpers';
import { useScholarshipForm } from '~/pages/admin/scholarships/hooks';

export default function ScholarshipModal({ scholarship, onClose, onSave, isSaving }) {
  const { isEdit, initial, form, set, handleSubmit } = useScholarshipForm(scholarship, { onSave, onClose });
  return (
    <ModalFrame title={isEdit ? MODAL_TITLES.edit : MODAL_TITLES.create} onClose={onClose} dismissible={!isSaving}>
      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <ScholarshipFormFields form={form} set={set} initialCoverage={initial.coverage} />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={isSaving}>
            Hủy
          </Button>
          <Button type="submit" disabled={isSaving}>
            {getSaveLabel(isSaving, isEdit)}
          </Button>
        </DialogFooter>
      </form>
    </ModalFrame>
  );
}
