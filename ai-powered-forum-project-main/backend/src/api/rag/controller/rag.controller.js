import { StatusCodes } from 'http-status-codes';
import {
  createDocumentFromUploadService,
  listDocumentsForUserService,
  getDocumentMetaService,
  getDocumentFileService,
  deleteDocumentService,
  searchInDocumentService,
  queryDocumentService,
  queryAllDocumentsService,
} from '../service/rag.service.js';

export const createDocumentController = async (req, res, next) => {
  try {
    const file = req.file;
    const userId = req.user.id;

    const data = await createDocumentFromUploadService({ file, userId });

    res.status(StatusCodes.CREATED).json({
      success: true,
      message: 'Document uploaded and processed.',
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const listDocumentsController = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const data = await listDocumentsForUserService(userId);

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Documents fetched successfully.',
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const getDocumentMetaController = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    const userId = req.user.id;

    const data = await getDocumentMetaService({ documentId, userId });

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Document fetched successfully.',
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const getDocumentFileController = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    const userId = req.user.id;

    const { filePath, title, mimeType } = await getDocumentFileService({
      documentId,
      userId,
    });

    res.setHeader('Content-Type', mimeType || 'application/pdf');
    res.setHeader(
      'Content-Disposition',
      `inline; filename="${encodeURIComponent(title)}"`
    );
    res.sendFile(filePath);
  } catch (error) {
    next(error);
  }
};

export const deleteDocumentController = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    const userId = req.user.id;

    const data = await deleteDocumentService({ documentId, userId });

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Document deleted successfully.',
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const searchInDocumentController = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    const { query, k } = req.query;
    const userId = req.user.id;

    const data = await searchInDocumentService({
      documentId,
      query,
      k,
      userId,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Ranked chunk excerpts',
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const queryAllDocumentsController = async (req, res, next) => {
  try {
    const { query, k } = req.body;
    const userId = req.user.id;

    const data = await queryAllDocumentsService({
      userId,
      query,
      k,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Cross-document RAG query completed',
      data,
    });
  } catch (error) {
    next(error);
  }
};

export const queryDocumentController = async (req, res, next) => {
  try {
    const { documentId } = req.params;
    const { query } = req.body;
    const userId = req.user.id;

    const data = await queryDocumentService({
      documentId,
      query,
      userId,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Answer and citations',
      data,
    });
  } catch (error) {
    next(error);
  }
};
