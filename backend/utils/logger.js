const logAction = async (knex, { userId, action, resource, req }) => {
  try {
    await knex('audit_logs').insert({
      user_id: userId,
      action: action,
      resource: resource,
      metadata: JSON.stringify({
        ip: req.ip,
        userAgent: req.get('User-Agent'),
      })
    });
  } catch (err) {
    console.error("Audit Log Failed:", err.message);
    // We don't throw the error here because we don't want 
    // a logging failure to crash the actual user action.
  }
};

module.exports = { logAction };