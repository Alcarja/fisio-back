import { Router } from "express";
import { getRoot, getHealth, getDbHealth } from "../controllers/health.controller.js";

const router = Router();

router.get("/", getRoot);
router.get("/health", getHealth);
router.get("/health/db", getDbHealth);

export default router;
