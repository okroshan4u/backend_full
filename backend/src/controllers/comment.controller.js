import mongoose from "mongoose"
import { asyncHandler } from "../utils/asyncHandler"
import { ApiError } from "../utils/ApiError"
import { comment } from "../models/comment.model"

const getVideoComment = asyncHandler(async(req, res)=>{
    const {videoId} = req.params

    const {page = 1, limit = 10} = req.query

    if(!videoId){
        throw new ApiError(404, "Video not found")
    }

    // const videoComment = await comment.find({ video: videoId })
    //                     .populate("owner", "fullname username avatar")
    //                     .skip((page-1)*limit)
    //                     .limit(Number(limit))

    // using aggregate pipeline

    const videoComment = await comment.aggregate([
        {
            $match:{
                video: new mongoose.Types.ObjectId(videoId)
            }
        },
        {
            $lookup:{
                from:"users",
                localField:"owner",
                foreignField:"_id",
                as :"owner"
            }
        },
        {
            $addFields:{
                owner:{
                    $first:"$owner"
                }
            }
        },
        {
            $skip:(Number(page) - 1) * Number(limit)
        },
        {
            $limit:Number(limit)
        }
    ])

})