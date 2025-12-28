import express from "express";
import {
  upsertTemplate,
  getTemplate,
} from "../controllers/templateController.js";

const router = express.Router();

router.post("/template", upsertTemplate);
router.get("/template", getTemplate);

export default router;
