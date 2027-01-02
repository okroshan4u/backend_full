import mongoose from "mongoose"
import { asyncHandler } from "../utils/asyncHandler.js"
import { ApiError } from "../utils/ApiError.js"
import { comment } from "../models/comment.model.js"
import { ApiResponse } from "../utils/ApiResponse.js"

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


    // In Mongoose, normal query methods like find() automatically cast values according 
    // to the schema data types. For example, if the video field is of type ObjectId and 
    // we pass videoId as a string, Mongoose automatically converts it into an ObjectId.
    //  However, aggregation pipelines do not perform automatic schema-based type casting.
    // Therefore, when using aggregate(), we need to manually convert the string videoId into 
    // an ObjectId using new mongoose.Types.ObjectId(videoId) to ensure proper matching.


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


const addComment = asyncHandler(async(req, res)=>{
    const {videoId} = req.params
    const {content} = req.body
    const owner = req.user._id

    if(!videoId){
        throw new ApiError(404, "vidoeId not found to add a comment")
    }

    if((content?.trim() === "" || content == undefined)){
        throw new ApiError(404, "No comment added or found")
    }

    const newComment = await comment.create({
        content:content, 
        video: videoId , 
        owner:owner
    })

    if(!newComment){
        throw new ApiError(401, "Error while creating doc for the comment")
    }

    return res
    .status(201)
    .json(new ApiResponse(201, newComment , "Comment added successfully"))
    
   
})

const updateComment = asyncHandler(async(req, res)=>{
    const {videoId, comment_id} = req.params
    const {content} = req.body 

    // Authenticated user ki ID
    const owner = req.user._id 

    if(!videoId){
        throw new ApiError(401, "videoId is not found while updating the comment")
    }

    if(!comment_id){
        throw new ApiError(401, "videoId is not found while updating the comment")
    }

     if (!content?.trim()) {
        throw new ApiError(400, "Comment content is required")
    }

    const updatedComment = await comment.findOneAndUpdate(
        {
            _id : comment_id,
            video:videoId,
            owner:owner
        },
        {
            $set:{
                content:content.trim()
            }
        },
        {
            new : true,
            runValidators: true
        }
    )

    if(!updatedComment){
        throw new ApiError(404, "Comment not found or you are not authorized to update it")
    }

    return res
    .status(200)
    .json(new ApiResponse(200, updatedComment , "Comment updated successfully"))

})

const deleteComment = asyncHandler(async (req, res) => {
    const {videoId, comment_id} =  req.params

    // Authenticated user ID
    const owner = req.user._id

    if(!videoId){
        throw new ApiError(404, "videoId not found while deleting the comment")
    }
    if(!comment_id){
        throw new ApiError(404, "comment_id not found while deleting the comment")
    }

     const deletedComment = await comment.findOneAndDelete(
        {
            _id:comment_id,
            video:videoId,
            owner:owner
        }
    )

    if(!deletedComment){
        throw new ApiError(404, "Comment not found or you are not authorized to delete it")
    }

    return res
    .status(200)
    .json(new ApiResponse(200, deletedComment , "Comment deleted succesfully"))

})



export {
    getVideoComment,
    addComment,
    updateComment,
    deleteComment
}