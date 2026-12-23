import auditLogService from '~/services/auditLog.service.js';

class AuditLogController {
  async list(req, res) {
    const { data, meta } = await auditLogService.list(req.query);
    return res.success(data, 'OK', meta);
  }
}

export default new AuditLogController();
