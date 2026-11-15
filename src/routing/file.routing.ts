import express from "express";
import { uploadFileDocumentService, uploadTutorialDocumentService, getTutorialDocumentService } from "../services/file/file.service";

const fileRouting = express.Router();
fileRouting.post("/upload", uploadFileDocumentService);
fileRouting.post("/upload-tutorial", uploadTutorialDocumentService);
fileRouting.get("/tutorial", getTutorialDocumentService);

export default fileRouting;
