
export function errorHandler(err, req, res, next) {
  console.error('\n========== BACKEND ERROR ==========');
  console.error(err);
  console.error('===================================\n');

  res.status(err.status || 500).json({
    message: err.message || 'Internal Server Error',
  });
}
