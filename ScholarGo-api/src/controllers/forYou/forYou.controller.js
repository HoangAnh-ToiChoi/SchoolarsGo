import forYouService from '~/services/forYou/forYou.service.js';

class ForYouController {
  async list(req, res) {
    const { items, meta } = await forYouService.getForYou(req.user.id, req.query);
    return res.success(items, 'OK', meta);
  }
}

export default new ForYouController();
