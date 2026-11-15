import { Response } from "express";
import { uploadFileDocument, uploadTutorialDocument } from "../../repository/file/file.repository";

export const uploadFileDocumentService = async (
  req: any,
  res: Response,
  next: any
) => {
  try {
    const { status, statusCode, data, message } : any = await uploadFileDocument({...req.body});

    if (status === "success") {
      return res.status(statusCode).send({
        message: message,
        data: data,
        status: status,
      });
    } else {
      return res.status(statusCode).send({
        data,
        message,
        status,
      });
    }
  } catch (err: any) {
    next(err);
  }
};

export const uploadTutorialDocumentService = async (
  req: any,
  res: Response,
  next: any
) => {
  try {
    const { status, statusCode, data, message } : any = await uploadTutorialDocument({...req.body});

    if (status === "success") {
      return res.status(statusCode).send({
        message: message,
        data: data,
        status: status,
      });
    } else {
      return res.status(statusCode).send({
        data,
        message,
        status,
      });
    }
  } catch (err: any) {
    next(err);
  }
};

export const getTutorialDocumentService = async (
  req: any,
  res: Response,
  next: any
) => {
  try {
    const fs = require("fs");
    const path = require("path");
    const isVercel = process.env.VERCEL === "1" || process.env.VERCEL_ENV;
    const dirsToCheck = [
      isVercel ? path.join("/tmp", "public") : null,
      path.join(__dirname, "../../../public"),
      path.join(__dirname, "../../public"),
      path.join(process.cwd(), "public"),
    ].filter(Boolean);

    let foundFile: string | null = null;
    for (const dir of dirsToCheck) {
      if (fs.existsSync(dir)) {
        const files = fs.readdirSync(dir);
        const match = files.find((f: string) => f.toLowerCase().startsWith("tutorial."));
        if (match) {
          foundFile = path.join(dir, match);
          break;
        }
      }
    }

    if (!foundFile || !fs.existsSync(foundFile)) {
      return res.status(404).send({ status: "error", message: "Tutorial file not found" });
    }

    const filename = path.basename(foundFile);
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    if (filename.endsWith(".docx")) {
      res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
    } else if (filename.endsWith(".pdf")) {
      res.setHeader("Content-Type", "application/pdf");
    } else {
      res.setHeader("Content-Type", "application/octet-stream");
    }

    const fileStream = fs.createReadStream(foundFile);
    fileStream.pipe(res);
  } catch (err: any) {
    next(err);
  }
};
