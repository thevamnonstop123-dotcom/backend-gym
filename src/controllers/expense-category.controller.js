'use strict';

const service = require('../services/expense/expense-category.service');

function createListCategoriesHandler(list) {
  return async function listCategories(req, res, next) {
    try {
      res.status(200).json({ data: await list(req.validated.query) });
    } catch (error) {
      next(error);
    }
  };
}

function createCreateCategoryHandler(create) {
  return async function createCategory(req, res, next) {
    try {
      res.status(201).json({ data: { category: await create(req.validated.body) } });
    } catch (error) {
      next(error);
    }
  };
}

function createUpdateCategoryHandler(update) {
  return async function updateCategory(req, res, next) {
    try {
      const category = await update(req.validated.params.categoryId, req.validated.body);
      res.status(200).json({ data: { category } });
    } catch (error) {
      next(error);
    }
  };
}

function createDeleteCategoryHandler(remove) {
  return async function deleteCategory(req, res, next) {
    try {
      await remove(req.validated.params.categoryId);
      res.status(204).end();
    } catch (error) {
      next(error);
    }
  };
}

module.exports = {
  createCreateCategoryHandler,
  createDeleteCategoryHandler,
  createListCategoriesHandler,
  createUpdateCategoryHandler,
  createCategory: createCreateCategoryHandler(service.createCategory),
  deleteCategory: createDeleteCategoryHandler(service.deleteCategory),
  listCategories: createListCategoriesHandler(service.listCategories),
  updateCategory: createUpdateCategoryHandler(service.updateCategory)
};