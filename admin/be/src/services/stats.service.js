import { APPLICATION_STATUSES } from '~/constants/application.js';
import { INGESTION_WEEKS, TOP_COUNTRIES, USER_WEEKS, VIEW_DAYS } from '~/constants/stats.js';
import statsModel from '~/models/stats.model.js';

class StatsService {
  getSummary() {
    return statsModel.getSummary();
  }

  async getCharts() {
    const [usersByWeek, statusRows, countryRows, viewsByDay, ingestionByWeek] = await Promise.all([
      statsModel.getUsersByWeek(USER_WEEKS),
      statsModel.getApplicationsByStatus(),
      statsModel.getOpenScholarshipsByCountry(),
      statsModel.getViewsByDay(VIEW_DAYS),
      statsModel.getIngestionByWeek(INGESTION_WEEKS),
    ]);

    return {
      usersByWeek,
      applicationsByStatus: this.#fillStatuses(statusRows),
      scholarshipsByCountry: this.#foldCountries(countryRows),
      viewsByDay,
      ingestionByWeek,
    };
  }

  // Trạng thái chưa có đơn nào vẫn hiện với số 0
  #fillStatuses(rows) {
    const counts = new Map(rows.map(row => [row.status, row.count]));
    return APPLICATION_STATUSES.map(status => ({ status, count: counts.get(status) ?? 0 }));
  }

  // Nhiều nước quá thì cột bé li ti: giữ vài nước đầu, còn lại gộp thành một dòng country = null (FE ghi "Khác")
  #foldCountries(rows) {
    const top = rows.slice(0, TOP_COUNTRIES);
    const rest = rows.slice(TOP_COUNTRIES);
    if (rest.length === 0) return top;

    const count = rest.reduce((sum, row) => sum + row.count, 0);
    return [...top, { country: null, count }];
  }
}

export default new StatsService();
