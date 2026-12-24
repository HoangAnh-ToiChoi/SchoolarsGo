import { issueTicket } from '~/channels/index.js';

class ChannelController {
  async getUser(req, res) {
    const ticket = await issueTicket(req.user.id);
    return res.success(ticket);
  }
}

export default new ChannelController();
