import interactionService from '~/services/interaction/interaction.service.js';

class InteractionController {
  async recordView(req, res) {
    await interactionService.recordView(req.user.id, req.body.scholarship_id);
    return res.success(null, 'OK');
  }
}

export default new InteractionController();
