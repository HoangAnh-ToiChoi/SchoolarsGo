// Bảng ngành để so ngành của người dùng với ngành ghi trong học bổng (utils/recommend/fieldMatch.js).
// `names`: mọi cách viết, chữ thường không dấu, tiếng Anh lẫn tiếng Việt. Thêm ngành mới thì thêm một dòng ở đây.

// Điểm ba mức. Khối rộng để đúng 0,5 vì mail mời quay lại (COMEBACK_FIELD_SIMILARITY) và lý do ở trang Gợi ý
// tính "khớp ngành" từ 0,5: hạ thấp hơn thì học bổng ghi "STEM" không còn được gửi mail
const FIELD_MATCH_SCORES = Object.freeze({ exact: 1, near: 0.7, broad: 0.5 });

// Khối ngành rộng: học bổng ghi "STEM" nhận nhiều ngành nhưng không nhắm riêng ngành nào
const FIELD_AREAS = Object.freeze({
  stem: { names: ['stem'] },
  technology: { names: ['technology', 'technologies', 'technical sciences', 'digital', 'digital sciences', 'cong nghe'], areas: ['stem'] },
  engineering: { names: ['engineering', 'engineering sciences', 'engineering science', 'ky thuat'], areas: ['stem'] },
  science: { names: ['science', 'sciences', 'natural sciences', 'natural science', 'khoa hoc', 'khoa hoc tu nhien'], areas: ['stem'] },
  health: { names: ['health', 'health sciences', 'health science', 'health research', 'suc khoe'] },
  business: { names: ['business', 'commerce', 'management', 'entrepreneurship', 'kinh doanh', 'quan ly'] },
  socialScience: { names: ['social sciences', 'social science', 'behavioural sciences', 'khoa hoc xa hoi'] },
  humanities: { names: ['humanities', 'nhan van', 'khoa hoc xa hoi va nhan van'] },
  arts: { names: ['arts', 'art', 'creative arts', 'fine arts', 'nghe thuat'] },
});

// `near`: ngành gần, chỉ cần ghi một chiều. `areas`: khối rộng chứa ngành này
const FIELDS = Object.freeze({
  software: { names: ['software engineering', 'software development', 'software design', 'software', 'cong nghe phan mem', 'ky thuat phan mem', 'phan mem'], near: ['computerScience', 'dataScience', 'artificialIntelligence', 'cybersecurity'], areas: ['technology', 'engineering'] },
  computerScience: { names: ['computer science and engineering', 'computer science', 'computer sciences', 'computer engineering', 'informatics', 'computing', 'information technology', 'information systems', 'it', 'cs', 'cntt', 'cong nghe thong tin', 'khoa hoc may tinh', 'ky thuat may tinh', 'he thong thong tin', 'programming'], near: ['dataScience', 'artificialIntelligence', 'cybersecurity'], areas: ['technology', 'engineering'] },
  dataScience: { names: ['data science', 'data analytics', 'big data', 'data', 'khoa hoc du lieu'], near: ['artificialIntelligence', 'mathematics'], areas: ['technology', 'science'] },
  artificialIntelligence: { names: ['artificial intelligence', 'machine learning', 'ai', 'tri tue nhan tao', 'hoc may'], near: ['robotics'], areas: ['technology'] },
  cybersecurity: { names: ['cybersecurity', 'cyber security', 'information security', 'an toan thong tin', 'an ninh mang'], areas: ['technology'] },
  mathematics: { names: ['mathematics', 'applied mathematics', 'mathematical sciences', 'maths', 'statistics', 'toan', 'toan hoc', 'thong ke'], near: ['physics'], areas: ['science'] },
  physics: { names: ['physics', 'astronomy', 'astrophysics', 'vat ly'], areas: ['science'] },
  chemistry: { names: ['chemistry', 'chemical engineering', 'hoa hoc', 'ky thuat hoa hoc'], near: ['materials', 'biology'], areas: ['science', 'engineering'] },
  biology: { names: ['biology', 'biological sciences', 'biochemistry', 'life sciences', 'life science', 'sinh hoc'], near: ['biotechnology', 'biomedical'], areas: ['science'] },
  biotechnology: { names: ['biotechnology', 'bioengineering', 'cong nghe sinh hoc'], near: ['biomedical', 'agriculture'], areas: ['science', 'technology'] },
  geoscience: { names: ['geosciences', 'geoscience', 'geography', 'geology', 'dia ly', 'dia chat'], near: ['environment'], areas: ['science'] },
  mechanical: { names: ['mechanical engineering', 'mechanical', 'automotive engineering', 'co khi', 'ky thuat co khi', 'ky thuat o to'], near: ['aerospace', 'robotics', 'industrial', 'materials', 'electrical'], areas: ['engineering'] },
  aerospace: { names: ['aerospace engineering', 'aerospace', 'aeronautics', 'hang khong vu tru'], areas: ['engineering'] },
  electrical: { names: ['electrical engineering', 'electronic engineering', 'electrical', 'electronic', 'electronics', 'telecommunications', 'ky thuat dien', 'dien tu', 'vien thong'], near: ['robotics', 'energy', 'computerScience'], areas: ['engineering'] },
  robotics: { names: ['robotics', 'mechatronics', 'automation', 'co dien tu', 'tu dong hoa'], areas: ['engineering', 'technology'] },
  civil: { names: ['civil engineering', 'infrastructure', 'construction', 'xay dung', 'ky thuat xay dung'], near: ['architecture'], areas: ['engineering'] },
  industrial: { names: ['industrial engineering', 'manufacturing', 'logistics', 'supply chain', 'ky thuat cong nghiep', 'chuoi cung ung'], areas: ['engineering', 'business'] },
  materials: { names: ['materials science', 'materials engineering', 'materials', 'khoa hoc vat lieu'], areas: ['engineering', 'science'] },
  energy: { names: ['energy', 'clean energy', 'renewable energy', 'sustainable energy', 'nang luong'], near: ['environment'], areas: ['engineering'] },
  architecture: { names: ['architecture', 'urban planning', 'urban studies', 'built environment', 'kien truc', 'quy hoach'], near: ['design'], areas: ['arts'] },
  environment: { names: ['environmental science', 'environmental sciences', 'environmental studies', 'environmental management', 'environmental sustainability', 'environmental', 'environment', 'sustainability', 'sustainability science', 'climate change', 'climate', 'marine conservation', 'natural resource management', 'waste management', 'water', 'khoa hoc moi truong', 'moi truong'], near: ['agriculture'], areas: ['science'] },
  agriculture: { names: ['agriculture', 'agricultural', 'fisheries', 'food science', 'nong nghiep', 'thuy san'], areas: ['science'] },
  businessAdministration: { names: ['business administration', 'business management', 'mba', 'quan tri kinh doanh'], near: ['finance', 'accounting', 'marketing', 'economics'], areas: ['business'] },
  finance: { names: ['finance', 'banking', 'taxation', 'tax', 'tai chinh', 'ngan hang'], near: ['accounting', 'economics'], areas: ['business'] },
  accounting: { names: ['accounting', 'auditing', 'ke toan', 'kiem toan'], areas: ['business'] },
  marketing: { names: ['marketing', 'advertising', 'quang cao'], near: ['media'], areas: ['business'] },
  economics: { names: ['economics', 'macroeconomic', 'kinh te', 'kinh te hoc'], near: ['publicPolicy'], areas: ['business', 'socialScience'] },
  law: { names: ['law', 'laws', 'human rights', 'luat'], near: ['publicPolicy', 'internationalRelations'], areas: ['socialScience', 'humanities'] },
  internationalRelations: { names: ['international relations', 'international affairs', 'global affairs', 'diplomacy', 'quan he quoc te', 'ngoai giao'], near: ['publicPolicy'], areas: ['socialScience'] },
  publicPolicy: { names: ['public policy', 'policy', 'policy analysis', 'public administration', 'social policy', 'political science', 'governance', 'chinh sach cong', 'chinh tri'], near: ['sociology'], areas: ['socialScience'] },
  sociology: { names: ['sociology', 'anthropology', 'development studies', 'social work', 'xa hoi hoc'], areas: ['socialScience', 'humanities'] },
  psychology: { names: ['psychology', 'social psychology', 'neuroscience', 'cognitive science', 'tam ly', 'tam ly hoc'], areas: ['socialScience', 'health'] },
  medicine: { names: ['medicine', 'medical sciences', 'medical', 'experimental medicine', 'y khoa', 'y hoc'], near: ['publicHealth', 'nursing', 'pharmacy', 'biomedical'], areas: ['health'] },
  publicHealth: { names: ['public health', 'health policy', 'health equity', 'y te cong cong'], near: ['nursing', 'biomedical'], areas: ['health'] },
  nursing: { names: ['nursing', 'dieu duong'], areas: ['health'] },
  pharmacy: { names: ['pharmacy', 'pharmacology', 'duoc', 'duoc hoc'], areas: ['health'] },
  biomedical: { names: ['biomedical engineering', 'biomedical sciences', 'biomedical', 'biomedicine', 'health technology', 'ky thuat y sinh'], areas: ['health', 'engineering'] },
  education: { names: ['education', 'teaching', 'pedagogy', 'giao duc', 'su pham'], near: ['linguistics'], areas: ['socialScience', 'humanities'] },
  linguistics: { names: ['linguistics', 'languages', 'tesol', 'ngon ngu', 'ngon ngu hoc'], areas: ['humanities'] },
  history: { names: ['history', 'theology', 'philosophy', 'lich su', 'triet hoc'], areas: ['humanities'] },
  design: { names: ['design', 'fashion', 'graphic design', 'thiet ke', 'thoi trang'], near: ['media'], areas: ['arts'] },
  media: { names: ['media', 'communication', 'communications', 'journalism', 'truyen thong', 'bao chi'], areas: ['arts', 'socialScience', 'humanities'] },
});

export { FIELD_MATCH_SCORES, FIELD_AREAS, FIELDS };
