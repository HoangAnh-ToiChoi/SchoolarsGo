import FormField from '~/pages/admin/scholarships/components/formField';
import { DEGREE_OPTIONS, MAX_AGE_RANGE, MAX_LONG_TEXT, NATIONALITY_INPUT_PATTERN } from '~/pages/admin/scholarships/constants';
import { getCoverageOptions } from '~/pages/admin/scholarships/helpers';

const WIDE = 'sm:col-span-2';
const FIELD_CLASS =
  'h-control w-full rounded-inner border border-line bg-surface px-3.5 text-ui text-heading placeholder:text-fg-muted transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-ring/20';
const TEXTAREA_CLASS =
  'w-full resize-none rounded-inner border border-line bg-surface px-3.5 py-2.5 text-ui text-heading placeholder:text-fg-muted transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-ring/20';

export default function ScholarshipFormFields({ form, set, initialCoverage }) {
  const bind = (key) => ({ value: form[key], onChange: (e) => set(key, e.target.value) });
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <FormField label="Tên học bổng *" className={WIDE}>
        <input required {...bind('title')} className={FIELD_CLASS} placeholder="Tên học bổng" />
      </FormField>
      <FormField label="Tổ chức cấp *">
        <input required {...bind('provider')} className={FIELD_CLASS} placeholder="Tên tổ chức" />
      </FormField>
      <FormField label="Quốc gia *">
        <input required {...bind('country')} className={FIELD_CLASS} placeholder="UK, USA..." />
      </FormField>
      <FormField label="Bậc học">
        <select required {...bind('degree')} className={FIELD_CLASS}>
          <option value="">Chọn bậc học</option>
          {DEGREE_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </FormField>
      <FormField label="Ngôn ngữ">
        <input {...bind('language')} className={FIELD_CLASS} placeholder="English, Korean..." />
      </FormField>
      <FormField label="Hình thức">
        <select {...bind('coverage')} className={FIELD_CLASS}>
          <option value="">Chọn hình thức</option>
          {getCoverageOptions(initialCoverage).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </FormField>
      <FormField label="Giá trị (USD)">
        <input type="number" min="0" step="any" {...bind('amount')} className={FIELD_CLASS} placeholder="10000" />
      </FormField>
      <FormField label="Hạn nộp">
        <input type="date" {...bind('deadline')} className={FIELD_CLASS} />
      </FormField>
      {/* Bộ kéo học bổng không điền hai ô này: để trống thì trang chi tiết hiện "Chưa rõ" */}
      <FormField label="Quốc tịch được nhận">
        <input
          {...bind('eligible_nationalities')}
          pattern={NATIONALITY_INPUT_PATTERN}
          title="Mã quốc gia 2 chữ, cách nhau dấu phẩy, ví dụ VN, LA"
          className={FIELD_CLASS}
          placeholder="VN, LA, KH (trống = chưa rõ)"
        />
      </FormField>
      <FormField label="Tuổi tối đa">
        <input
          type="number"
          min={MAX_AGE_RANGE.min}
          max={MAX_AGE_RANGE.max}
          step="1"
          {...bind('max_age')}
          className={FIELD_CLASS}
          placeholder="35 (trống = chưa rõ)"
        />
      </FormField>
      <FormField label="Mô tả" className={WIDE}>
        <textarea rows={3} maxLength={MAX_LONG_TEXT} {...bind('summary')} className={TEXTAREA_CLASS} placeholder="Mô tả học bổng..." />
      </FormField>
      <FormField label="Yêu cầu" className={WIDE}>
        <textarea rows={3} maxLength={MAX_LONG_TEXT} {...bind('requirements')} className={TEXTAREA_CLASS} placeholder="GPA tối thiểu, IELTS..." />
      </FormField>
    </div>
  );
}
