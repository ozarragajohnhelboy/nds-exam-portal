// Ensure knex is imported/required at the top of your file
// const knex = require('../db/knex'); // Adjust path to your knex configuration

const softDeleteUser = async (req, res) => {
  const { id } = req.params;

  try {
    // Knex equivalent to prisma.user.update
    const affectedRows = await knex('users')
      .where({ id: id }) // or .where('id', id)
      .update({
        deleted_at: new Date() // Matches the column name in your migration
      });

    if (affectedRows === 0) {
      return res.status(404).json({ error: "User not found" });
    }

    res.status(200).json({ message: "User deactivated" });
  } catch (error) {
    console.error('Soft Delete Error:', error.message);
    res.status(500).json({ error: "Failed to deactivate user" });
  }
};

module.exports = {
  softDeleteUser,
  // ... other exports
};