"""Tên các nước, để phân biệt "chưa có học bổng ở nước này" với "không nhận ra tên nước".

Chỉ công cụ MCP dùng. Thêm tên vào bảng của chatbot (retrieval/regions.py) thì nó bắt nhầm chữ thường.
"""

# Nước có thật mà regions.py chưa có
OTHER_COUNTRIES = tuple(
    name.strip()
    for name in (
        "Afghanistan, Albania, Algeria, Andorra, Angola, Antigua and Barbuda, Argentina, Armenia, "
        "Azerbaijan, Bahamas, Bahrain, Bangladesh, Barbados, Belarus, Belize, Benin, Bhutan, Bolivia, "
        "Bosnia and Herzegovina, Botswana, Brazil, Burkina Faso, Burundi, Cambodia, Cameroon, Cape Verde, "
        "Central African Republic, Chad, Chile, Colombia, Comoros, Congo, Costa Rica, Cuba, Cyprus, "
        "Democratic Republic of the Congo, Djibouti, Dominica, Dominican Republic, East Timor, Ecuador, "
        "Egypt, El Salvador, Equatorial Guinea, Eritrea, Eswatini, Ethiopia, Fiji, Gabon, Gambia, Georgia, "
        "Ghana, Grenada, Guatemala, Guinea, Guinea-Bissau, Guyana, Haiti, Honduras, Iran, Iraq, Israel, "
        "Ivory Coast, Jamaica, Jordan, Kazakhstan, Kenya, Kiribati, Kosovo, Kuwait, Kyrgyzstan, Laos, "
        "Lebanon, Lesotho, Liberia, Libya, Liechtenstein, Macau, Madagascar, Malawi, Maldives, Mali, "
        "Marshall Islands, Mauritania, Mauritius, Mexico, Micronesia, Moldova, Monaco, Mongolia, Montenegro, "
        "Morocco, Mozambique, Myanmar, Namibia, Nauru, Nepal, Nicaragua, Niger, Nigeria, North Korea, "
        "North Macedonia, Oman, Pakistan, Palau, Palestine, Panama, Papua New Guinea, Paraguay, Peru, Qatar, "
        "Russia, Rwanda, Saint Kitts and Nevis, Saint Lucia, Saint Vincent and the Grenadines, Samoa, "
        "San Marino, Sao Tome and Principe, Saudi Arabia, Senegal, Serbia, Seychelles, Sierra Leone, "
        "Solomon Islands, Somalia, South Africa, South Sudan, Sri Lanka, Sudan, Suriname, Syria, Tajikistan, "
        "Tanzania, Togo, Tonga, Trinidad and Tobago, Tunisia, Turkmenistan, Tuvalu, Uganda, Ukraine, "
        "United Arab Emirates, Uruguay, Uzbekistan, Vanuatu, Vatican City, Venezuela, Yemen, Zambia, Zimbabwe"
    ).split(",")
)
# Cách gọi khác, ngoài tên tiếng Việt chính ở regions.py. Dấu, khoảng trắng và gạch nối không ảnh hưởng
OTHER_NAMES = {
    "United Kingdom": "Anh Quốc, Liên hiệp Anh, Liên hiệp Anh và Bắc Ireland, Britain, GB, Bắc Ireland, "
    "Northern Ireland, Xứ Wales, Xcốt-len, United Kingdom of Great Britain and Northern Ireland",
    "United States": "Hoa Kỳ, Mỹ Quốc, Hợp chủng quốc Hoa Kỳ, Hợp chúng quốc Hoa Kỳ, Hợp chủng quốc Mỹ",
    "Germany": "Đức Quốc, Deutschland",
    "France": "Pháp Quốc",
    "Italy": "Italia, I-ta-li-a, Ý Đại Lợi",
    "Spain": "España",
    "Portugal": "Bồ",
    "Netherlands": "Hoà Lan",
    "Belgium": "Bỉ Quốc",
    "Switzerland": "Thụy Sỹ",
    "Norway": "Nauy",
    "Iceland": "Ai-xơ-len, Băng Đảo",
    "Ireland": "Ai-len, Ái Nhĩ Lan",
    "Czech Republic": "Czechia, Tiệp, Tiệp Khắc",
    "Slovakia": "Xlô-va-ki-a",
    "Slovenia": "Xlô-ven-ni-a, Xlô-vê-ni-a",
    "Hungary": "Hung-ga-ri, Hung Gia Lợi",
    "Romania": "Ru-ma-ni, Rumani",
    "Bulgaria": "Bun-ga-ri",
    "Croatia": "Crô-a-ti-a",
    "Estonia": "E-xtô-ni-a",
    "Latvia": "Lát-vi-a",
    "Lithuania": "Lít-va",
    "Luxembourg": "Lúc-xăm-bua, Lục Xâm Bảo",
    "Malta": "Man-ta",
    "Turkey": "Türkiye, Thổ",
    "Australia": "Úc Châu, Úc Đại Lợi, Ô-xtrây-li-a",
    "New Zealand": "Tân Tây Lan, Niu Di-lân, Niu Zi-lân",
    "Canada": "Ca-na-đa, Gia Nã Đại",
    "Japan": "Nhật, Nhật Quốc",
    "South Korea": "Hàn, Nam Hàn, Nam Triều Tiên, Đại Hàn Dân Quốc",
    "North Korea": "Triều Tiên, Bắc Triều Tiên, Bắc Hàn",
    "China": "Trung Hoa, Nhân dân Trung Hoa, People's Republic of China, PRC, Mainland China",
    "Taiwan": "Republic of China, Đài Bắc Trung Hoa",
    "Hong Kong": "Hương Cảng, HK",
    "Macau": "Macao, Ma Cao, Áo Môn",
    "Singapore": "Sing, Xin-ga-po, Xinh-ga-po, Sin-ga-po",
    "Malaysia": "Mã Lai, Ma-lai-xi-a, Malay",
    "Indonesia": "In-đô-nê-xi-a, Indo, Nam Dương",
    "Philippines": "Phi-líp-pin, Philippin, Philippine, Phi Luật Tân",
    "Brunei": "Bru-nây",
    "Thailand": "Thái",
    "India": "Ấn",
    "Vietnam": "Viet Nam, VN",
    "Laos": "Lào",
    "Cambodia": "Campuchia, Cam-pu-chia, Cao Miên",
    "Myanmar": "Mi-an-ma, Miến Điện, Burma",
    "East Timor": "Đông Timor, Timor-Leste",
    "Mongolia": "Mông Cổ",
    "Russia": "Nga, Nga Quốc, Russian Federation",
    "Ukraine": "U-crai-na, Ukraina",
    "Belarus": "Bê-la-rút, Bạch Nga",
    "Cyprus": "Síp, Đảo Síp",
    "Egypt": "Ai Cập",
    "South Africa": "Nam Phi",
    "Morocco": "Ma-rốc",
    "Israel": "I-xra-en, Do Thái",
    "Saudi Arabia": "Ả Rập Xê Út, Ả Rập Saudi",
    "United Arab Emirates": "UAE, Các Tiểu vương quốc Ả Rập Thống nhất, Dubai",
    "Brazil": "Bra-xin, Brasil, Ba Tây",
    "Mexico": "Mê-hi-cô, Mễ Tây Cơ",
    "Argentina": "Ác-hen-ti-na",
    "Chile": "Chi-lê",
    "Ivory Coast": "Bờ Biển Ngà, Côte d'Ivoire",
}
