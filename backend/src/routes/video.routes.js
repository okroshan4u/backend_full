import {Router} from "express"
import { verifyJWT } from "../middlewares/auth.middlewares.js"
import { upload } from "../middlewares/multer.middleware.js"
import { getAllVideos, getVideoById, publishAVideo, updateVideo } from "../controllers/video.controller.js"



const router = Router()

// Secured Routes
// router.route("/").post(
//     verifyJWT,
//     upload.fields([
//         {
//             name:"videoFile",
//             maxCount:1
//         },
//         {
//             name:"thumbnail",
//             maxCount:1
//         }
//     ]),
//     publishAVideo
    
// )

router.route("/").post(
    verifyJWT,
       (req, res, next) => {
        console.log("Multer is starting...")
        next()
    },
    upload.fields([
        {
            name: "videoFile",
            maxCount: 1
        },
        {
            name: "thumbnail",
            maxCount: 1
        }
    ]),
    publishAVideo
)

router.route("/").get(verifyJWT, getAllVideos)

router.route("/:videoId").get(verifyJWT, getVideoById)

router.route("/:videoId").patch(verifyJWT,    
    upload.fields([
        { name: "videoFile", maxCount: 1 },
        { name: "thumbnail", maxCount: 1 }
    ]), 
    updateVideo)


export default router