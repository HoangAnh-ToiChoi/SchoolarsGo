import FormField from '~/pages/admin/scholarships/components/formField';
import { DEGREE_OPTIONS, MAX_AGE_RANGE, MAX_LONG_TEXT, NATIONALITY_INPUT_PATTERN } from '~/pages/admin/scholarships/constants';
import { getCoverageOptions } from '~/pages/admin/scholarships/helpers';

const WIDE = 'sm:col-span-2';

export default function ScholarshipFormFields({ form, set, initialCoverage }) {
  const bind = (key) => ({ value: form[key], onChange: (e) => set(key, e.target.value) });
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <FormField label="Tên học bổng *" className={WIDE}>
        <input required {...bind('title')} className="input" placeholder="Tên học bổng" />
      </FormField>
      <FormField label="Tổ chức cấp *">
        <input required {...bind('provider')} className="input" placeholder="Tên tổ chức" />
      </FormField>
      <FormField label="Quốc gia *">
        <input required {...bind('country')} className="input" placeholder="UK, USA..." />
      </FormField>
      <FormField label="Bậc học">
        <select required {...bind('degree')} className="input">
          <option value="">Chọn bậc học</option>
          {DEGREE_OPTIONS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </FormField>
      <FormField label="Ngôn ngữ">
        <input {...bind('language')} className="input" placeholder="English, Korean..." />
      </FormField>
      <FormField label="Hình thức">
        <select {...bind('coverage')} className="input">
          <option value="">Chọn hình thức</option>
          {getCoverageOptions(initialCoverage).map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </FormField>
      <FormField label="Giá trị (USD)">
        <input type="number" min="0" step="any" {...bind('amount')} className="input" placeholder="10000" />
      </FormField>
      <FormField label="Hạn nộp">
        <input type="date" {...bind('deadline')} className="input" />
      </FormField>
      {/* Bộ kéo học bổng không điền hai ô này: để trống thì trang chi tiết hiện "Chưa rõ" */}
      <FormField label="Quốc tịch được nhận">
        <input
          {...bind('eligible_nationalities')}
          pattern={NATIONALITY_INPUT_PATTERN}
          title="Mã quốc gia 2 chữ, cách nhau dấu phẩy, ví dụ VN, LA"
          className="input"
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
          className="input"
          placeholder="35 (trống = chưa rõ)"
        />
      </FormField>
      <FormField label="Mô tả" className={WIDE}>
        <textarea rows={3} maxLength={MAX_LONG_TEXT} {...bind('summary')} className="input resize-none" placeholder="Mô tả học bổng..." />
      </FormField>
      <FormField label="Yêu cầu" className={WIDE}>
        <textarea rows={3} maxLength={MAX_LONG_TEXT} {...bind('requirements')} className="input resize-none" placeholder="GPA tối thiểu, IELTS..." />
      </FormField>
    </div>
  );
}
