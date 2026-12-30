const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const app = require('./app');

const PORT = Number(process.env.PORT || 8000);

app.listen(PORT, () => {
  console.log(`E-SIS SD API running at http://localhost:${PORT}/api/v1`);
});
