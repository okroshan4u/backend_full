import mongoose from "mongoose"
import { asyncHandler } from "../utils/asyncHandler"
import { ApiError } from "../utils/ApiError"
import { comment } from "../models/comment.model"
import { ApiResponse } from "../utils/ApiResponse"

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
                as :"owner",
                pipeline:[
                    {
                        $project:{
                            fullname:1,
                            username:1,
                            avatar:1
                        }
                    }
                ]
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
            $sort: {
                createdAt: -1
            }
        },
        {
            $skip:(Number(page) - 1) * Number(limit)
        },
        {
            $limit:Number(limit)
        }
    ])

    return res
    .status(200)
    .json(new ApiResponse(200, videoComment , "comments fetched successfully"))

})


export {
    getVideoComment
}