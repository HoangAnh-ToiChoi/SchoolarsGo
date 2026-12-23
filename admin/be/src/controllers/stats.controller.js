import statsService from '~/services/stats.service.js';

class StatsController {
  async summary(req, res) {
    return res.success(await statsService.getSummary());
  }

  async charts(req, res) {
    return res.success(await statsService.getCharts());
  }
}

export default new StatsController();
