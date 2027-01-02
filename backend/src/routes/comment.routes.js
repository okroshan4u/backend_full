import {Router} from "express"
import { verifyJWT } from "../middlewares/auth.middlewares.js"
import { addComment, 
    deleteComment, 
    getVideoComment, 
    updateComment } from "../controllers/comment.controller.js"

const router = Router()

// Secured Routes

router.route("/:videoId").get(verifyJWT , getVideoComment)

router.route("/:videoId").post(verifyJWT, addComment)

router.route("/:videoId/:comment_id").patch(verifyJWT, updateComment)
router.route("/:videoId/:comment_id").delete(verifyJWT, deleteComment)


export default router