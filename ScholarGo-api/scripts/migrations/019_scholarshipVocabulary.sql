-- ============================================================
-- SCHOLARSGO — 019: từ vựng chuẩn của học bổng (nước, mức tài trợ)
-- ============================================================
-- Cùng một giá trị từng được viết nhiều kiểu: lượt kéo ghi coverage 'Tuition Only' trong khi bộ lọc so đúng chữ 'Tuition'
-- (lọc / theo dõi "Học phí" không bao giờ khớp); admin gõ nước "UK", "Việt Nam" trong khi lượt kéo ghi "United Kingdom",
-- "Vietnam". Từ nay mọi nơi ghi đi qua backend/src/utils/scholarshipVocabulary.js; file này đưa dữ liệu cũ về giá trị chuẩn.
-- Bảng cách viết dưới đây sinh từ constants/scholarshipVocabulary.js (thêm cách viết mới thì sửa ở đó, kèm migration nếu cần).
-- So sau khi: chữ thường, ký tự không phải chữ / số thành khoảng trắng, bỏ khoảng trắng thừa ("U.K." → "u k").
-- Cách viết không có trong bảng giữ nguyên. Chạy lại nhiều lần không lỗi: chỉ cập nhật dòng còn khác giá trị chuẩn.

BEGIN;

CREATE TEMP TABLE country_spellings (spelling TEXT PRIMARY KEY, canonical TEXT NOT NULL) ON COMMIT DROP;
INSERT INTO country_spellings (spelling, canonical) VALUES
    ('united kingdom', 'United Kingdom'), ('uk', 'United Kingdom'), ('u k', 'United Kingdom'), ('britain', 'United Kingdom'),
    ('great britain', 'United Kingdom'), ('england', 'United Kingdom'), ('scotland', 'United Kingdom'), ('wales', 'United Kingdom'),
    ('united states', 'United States'), ('usa', 'United States'), ('u s a', 'United States'), ('u s', 'United States'),
    ('america', 'United States'), ('united states of america', 'United States'), ('canada', 'Canada'), ('australia', 'Australia'),
    ('new zealand', 'New Zealand'), ('germany', 'Germany'), ('france', 'France'), ('netherlands', 'Netherlands'),
    ('the netherlands', 'Netherlands'), ('holland', 'Netherlands'), ('belgium', 'Belgium'), ('switzerland', 'Switzerland'),
    ('austria', 'Austria'), ('sweden', 'Sweden'), ('norway', 'Norway'), ('denmark', 'Denmark'),
    ('finland', 'Finland'), ('ireland', 'Ireland'), ('italy', 'Italy'), ('spain', 'Spain'),
    ('portugal', 'Portugal'), ('poland', 'Poland'), ('hungary', 'Hungary'), ('czech republic', 'Czech Republic'),
    ('czechia', 'Czech Republic'), ('russia', 'Russia'), ('turkey', 'Turkey'), ('türkiye', 'Turkey'),
    ('turkiye', 'Turkey'), ('japan', 'Japan'), ('china', 'China'), ('south korea', 'South Korea'),
    ('korea', 'South Korea'), ('taiwan', 'Taiwan'), ('hong kong', 'Hong Kong'), ('singapore', 'Singapore'),
    ('malaysia', 'Malaysia'), ('thailand', 'Thailand'), ('indonesia', 'Indonesia'), ('philippines', 'Philippines'),
    ('vietnam', 'Vietnam'), ('viet nam', 'Vietnam'), ('india', 'India'), ('brunei', 'Brunei'),
    ('united arab emirates', 'United Arab Emirates'), ('uae', 'United Arab Emirates'), ('qatar', 'Qatar'), ('saudi arabia', 'Saudi Arabia'),
    ('egypt', 'Egypt'), ('south africa', 'South Africa'), ('brazil', 'Brazil'), ('mexico', 'Mexico'),
    ('anh', 'United Kingdom'), ('anh quốc', 'United Kingdom'), ('anh quoc', 'United Kingdom'), ('vương quốc anh', 'United Kingdom'),
    ('vuong quoc anh', 'United Kingdom'), ('nước anh', 'United Kingdom'), ('nuoc anh', 'United Kingdom'), ('us', 'United States'),
    ('mỹ', 'United States'), ('my', 'United States'), ('hoa kỳ', 'United States'), ('hoa ky', 'United States'),
    ('nước mỹ', 'United States'), ('nuoc my', 'United States'), ('nz', 'New Zealand'), ('ca na đa', 'Canada'),
    ('ca na da', 'Canada'), ('úc', 'Australia'), ('uc', 'Australia'), ('nước úc', 'Australia'),
    ('nuoc uc', 'Australia'), ('đức', 'Germany'), ('duc', 'Germany'), ('nước đức', 'Germany'),
    ('nuoc duc', 'Germany'), ('pháp', 'France'), ('phap', 'France'), ('nước pháp', 'France'),
    ('nuoc phap', 'France'), ('hà lan', 'Netherlands'), ('ha lan', 'Netherlands'), ('bỉ', 'Belgium'),
    ('bi', 'Belgium'), ('thụy sĩ', 'Switzerland'), ('thuy si', 'Switzerland'), ('thuỵ sĩ', 'Switzerland'),
    ('thụy điển', 'Sweden'), ('thuy dien', 'Sweden'), ('thuỵ điển', 'Sweden'), ('na uy', 'Norway'),
    ('đan mạch', 'Denmark'), ('dan mach', 'Denmark'), ('phần lan', 'Finland'), ('phan lan', 'Finland'),
    ('ý', 'Italy'), ('y', 'Italy'), ('italia', 'Italy'), ('tây ban nha', 'Spain'),
    ('tay ban nha', 'Spain'), ('nga', 'Russia'), ('thổ nhĩ kỳ', 'Turkey'), ('tho nhi ky', 'Turkey'),
    ('nhật', 'Japan'), ('nhat', 'Japan'), ('nhật bản', 'Japan'), ('nhat ban', 'Japan'),
    ('trung quốc', 'China'), ('trung quoc', 'China'), ('hàn', 'South Korea'), ('han', 'South Korea'),
    ('hàn quốc', 'South Korea'), ('han quoc', 'South Korea'), ('đài loan', 'Taiwan'), ('dai loan', 'Taiwan'),
    ('hồng kông', 'Hong Kong'), ('mã lai', 'Malaysia'), ('ma lai', 'Malaysia'), ('thái lan', 'Thailand'),
    ('thai lan', 'Thailand'), ('phi líp pin', 'Philippines'), ('phi lip pin', 'Philippines'), ('philippin', 'Philippines'),
    ('việt nam', 'Vietnam'), ('ấn độ', 'India'), ('an do', 'India');

CREATE TEMP TABLE coverage_spellings (spelling TEXT PRIMARY KEY, canonical TEXT NOT NULL) ON COMMIT DROP;
INSERT INTO coverage_spellings (spelling, canonical) VALUES
    ('full', 'Full'), ('fully funded', 'Full'), ('full funding', 'Full'), ('full scholarship', 'Full'),
    ('toàn phần', 'Full'), ('toan phan', 'Full'), ('toàn phần full', 'Full'), ('toan phan full', 'Full'),
    ('partial', 'Partial'), ('partially funded', 'Partial'), ('partial funding', 'Partial'), ('partial scholarship', 'Partial'),
    ('bán phần', 'Partial'), ('ban phan', 'Partial'), ('bán phần partial', 'Partial'), ('ban phan partial', 'Partial'),
    ('tuition', 'Tuition'), ('tuition only', 'Tuition'), ('tuition waiver', 'Tuition'), ('tuition fee waiver', 'Tuition'),
    ('học phí', 'Tuition'), ('hoc phi', 'Tuition'), ('miễn học phí', 'Tuition'), ('mien hoc phi', 'Tuition'),
    ('học phí tuition', 'Tuition'), ('hoc phi tuition', 'Tuition'), ('stipend', 'Stipend'), ('living allowance', 'Stipend'),
    ('sinh hoạt phí', 'Stipend'), ('sinh hoat phi', 'Stipend'), ('sinh hoạt phí stipend', 'Stipend'), ('sinh hoat phi stipend', 'Stipend'),
    ('accommodation', 'Accommodation'), ('housing', 'Accommodation'), ('chỗ ở', 'Accommodation'), ('cho o', 'Accommodation'),
    ('chỗ ở accommodation', 'Accommodation'), ('cho o accommodation', 'Accommodation');

UPDATE scholarships AS s
   SET country = c.canonical
  FROM country_spellings AS c
 WHERE btrim(regexp_replace(lower(s.country), '[^[:alnum:]]+', ' ', 'g')) = c.spelling
   AND s.country <> c.canonical;

UPDATE scholarships AS s
   SET coverage = c.canonical
  FROM coverage_spellings AS c
 WHERE btrim(regexp_replace(lower(s.coverage), '[^[:alnum:]]+', ' ', 'g')) = c.spelling
   AND s.coverage <> c.canonical;

COMMIT;
