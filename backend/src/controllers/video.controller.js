import mongoose from "mongoose"
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2"
import { asyncHandler } from "../utils/asyncHandler.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import { ApiError } from "../utils/ApiError.js"
import { Video } from "../models/video.models.js"
import { uploadOnCloudinary } from "../utils/cloudinary.js"
import { comment } from "../models/comment.model.js"

const getAllVideos = asyncHandler(async(req, res)=>{
        const { page = 1, limit = 10, query, sortBy, sortType, userId } = req.query
   
         const filter = { isPublished: true };
   
        if(query){
            filter.$or = [
               {title:{$regex: query, $options: "i"}},
               {description:{$regex:query, $options: "i"}}
            ]
        }
   
        // if(userId){
        //    filter.owner = userId
        // }   // use this for populate method 

        if (userId) {
            if (!mongoose.Types.ObjectId.isValid(userId)) {
                throw new ApiError(400, "Invalid userId")
            }

            filter.owner = new mongoose.Types.ObjectId(userId)
        }
    // Yahan hum string ko explicitly MongoDB ObjectId mein convert kar rahe hain.
    // Conversion kyun zaroori hai?
    // Mongoose ke normal queries mein automatic type casting hoti hai:
    // Lekin aggregation pipeline mein automatic casting nahi hoti:
        const sortOptions = {}
   
        if(sortBy){
            // sortType agar "asc" ya "1" ho toh 1, warna default -1 (desc)
            sortOptions[sortBy] = sortType == 'asc' || sortType == "1" ? 1 : -1;
        }else{
           sortOptions.createdAt = - 1; // Default sort: sabse naye videos pehle
        }
   
        // const allVideos = await Video.find(filter)
        //                    .populate("owner", "fullname username avatar")
        //                    .sort(sortOptions)
        //                    .skip((Number(page)-1)*Number(limit))
        //                    .limit(Number(limit))


        const allVideos = await Video.aggregate([
            {
                $match: filter
            },
            {
                $lookup:{
                    from:"users",
                    localField:"owner",
                    foreignField:"_id",
                    as:"owner",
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
                $sort: sortOptions
            },
            {
                $skip:(Number(page) - 1) * Number(limit)
            },
            {
                $limit:Number(limit)
            }
        ])
   
       const totalVideos = await Video.countDocuments(filter)
   
       return res 
       .status(200)
       .json(new ApiResponse(200, 
           {allVideos , 
               pagination: {
                   totalVideos,
                   currentPage: Number(page),
                   totalPages: Math.ceil(totalVideos / Number(limit))
               }
           }, "all videos feteched successully"))
           
})

const publishAVideo = asyncHandler(async (req, res) => {
    const { title, description} = req.body
    // TODO: get video, upload to cloudinary, create video

    if(!title?.trim() || !description?.trim()){
        throw new ApiError(404, "Please provide title and description both")
    }

    const owner = req.user._id

    const vidoeLocalPath = req.files?.videoFile?.[0]?.path 
    const vidoeThumbnailPath = req.files?.thumbnail?.[0]?.path 

    if(!vidoeLocalPath){
        throw new ApiError(400, "Video file is required")
    }
    if(!vidoeThumbnailPath){
        throw new ApiError(400, "Video thumbnail is required")
    }

    const videoFile = await uploadOnCloudinary(vidoeLocalPath)
    const thumbnail = await uploadOnCloudinary(vidoeThumbnailPath)

    if(!videoFile){
        throw new ApiError(500, "Video upload failed")
    }

    if(!thumbnail){
        throw new ApiError(500, "thumbnail upload failed")
    }

    console.log("Video URL:", videoFile.secure_url)
    console.log("thumbnail URL:", thumbnail.secure_url)


    const video = await Video.create({
        videoFile:videoFile.secure_url,
        thumbnail:thumbnail.secure_url,
        duration:videoFile.duration,
        title,
        description,
        owner
    })


    return res.status(201).json(
        new ApiResponse(201,video, "Published a video")
    )

})

const getVideoById = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    //TODO: get video by id
    // if(!videoId){
    //     throw new ApiError(400, "video id is required or video not found")
    // }



    //Aggregation ka result hamesha array hota hai.
    // Agar video nahi mili toh result hoga:
    // []

    //JavaScript mein empty array truthy hota hai.
    //  video) kaam nahi karega.

    if (!mongoose.Types.ObjectId.isValid(videoId)) {
        throw new ApiError(400, "Invalid video ID")
    }

    const video = await Video.aggregate([
        {
            $match:{
                _id: new mongoose.Types.ObjectId(videoId)
            }
        },
        {
            $lookup:{
                from:"users",
                localField:"owner",
                foreignField:"_id",
                as:"owner",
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
                    // $first:"owner" // - "owner" → Normal string hai.
                    // - "$owner" → MongoDB ko bol rahe ho ki owner field ki value uthao.
                    $first:"$owner"
                }
            }
        }
    ])

    if (video.length === 0) {
        throw new ApiError(404, "Video not found")
    }

    return res
    .status(200)
    .json(new ApiResponse(200, video[0] , "Video fetched successfully"))


})

const updateVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    //TODO: update video details like title, description, thumbnail
    if(!mongoose.Types.ObjectId.isValid(videoId)){
        throw new ApiError(400,"invalid video id")
    }

    const existingVideo = await Video.findOne({
        _id:videoId,
        owner:req.user._id
    })

    if(!existingVideo){
        throw new ApiError(404, "video not found to update")
    }


    const {title , description} = req.body

    const updateData = {}

    if(title !== undefined){
            if (!title.trim()) {
                throw new ApiError(400, "Title cannot be empty")
            }
        updateData.title = title.trim()
    }
    if(description !== undefined){
        updateData.description = description.trim()
    }

    const thumbnailLocalPath = req.files?.thumbnail?.[0]?.path
    const videoFilePath = req.files?.videoFile?.[0]?.path 

    if(thumbnailLocalPath){
        const thumbnail = await uploadOnCloudinary(thumbnailLocalPath)

        if(!thumbnail){
            throw new ApiError(500, "thumbnail upload failed")
        }

        updateData.thumbnail = thumbnail.secure_url
    }

    if(videoFilePath){
        const videoFile = await uploadOnCloudinary(videoFilePath)

        if(!videoFile){
            throw new ApiError(500, "video upload failed")
        }
        updateData.videoFile = videoFile.secure_url
        updateData.duration = videoFile.duration
    }

    if(Object.keys(updateData).length === 0){
        throw new ApiError(404, "No fileds provided for update")
    }

    const Updatedvideo = await Video.findOneAndUpdate(
        {
            _id: videoId,
            owner:req.user._id
        },
        {
            $set:updateData
        },
        {new:true,
        runValidators:true

        }
    )

// comments
    /*
WHY DO WE CHECK BOTH _id AND owner WHILE UPDATING A VIDEO?

Suppose User A owns a video:
    videoId = "123"
    owner   = "111"

Now User B (owner ID = "222") tries to update User A's video.

Our query:
    Video.findOneAndUpdate(
        {
            _id: videoId,
            owner: req.user._id
        },
        {
            $set: updateData
        },
        { new: true }
    )

MongoDB checks TWO conditions:
    1. Does the video _id match?
    2. Does the owner ID match the logged-in user?

Since User B is not the owner:
    _id matches       -> TRUE
    owner matches    -> FALSE

Both conditions must match because MongoDB uses AND logic
when multiple fields are provided in a query.

Therefore:
    MongoDB returns null.
    The video is NOT updated.

IMPORTANT:
Checking only _id is not sufficient for authorization.
Someone who knows another user's videoId might try to update
that video.

By checking both _id and owner, we ensure that:
A user can update ONLY their own videos.

This is called OWNERSHIP VALIDATION / AUTHORIZATION.
*/


    return res
    .status(200)
    .json(new ApiResponse(200, Updatedvideo, "Video updated successfully"))

})


const deleteVideo = asyncHandler(async (req, res) => {
    const { videoId } = req.params
    //TODO: delete video
    const owner = req.user._id 

    if (!mongoose.Types.ObjectId.isValid(videoId)) {
        throw new ApiError(400, "Invalid video ID")
    }

    // Transaction ke methods

    // Method	                       Kaam
    // mongoose.startSession()	       Transaction session create karta hai
    // session.startTransaction()	   Transaction start karta hai
    // session.commitTransaction()	   Changes confirm karta hai
    // session.abortTransaction()	   Changes rollback karta hai
    // session.endSession()	Session    close karta hai

      // Step 1: Create a session
    const session = await mongoose.startSession()  // session created here

    try {
        // step 2: start transaction
        session.startTransaction()

        // Step 3: Delete video
        const deletedVideo = await Video.findOneAndDelete(
            {
                _id:videoId,
                owner:owner
            },
            {session}
        )
        
        if(!deletedVideo){
            throw new ApiError(500, "Video deletion failed")
        }

        // Step 4: Delete all comments of this video
        await comment.deleteMany(
            {
                video:videoId
            },
            {session}
        )

         // Step 5: Commit transaction
         await session.commitTransaction()

        return res
        .status(200)
        .json(new ApiResponse(200, deletedVideo , "Video deleted succesully"))
    } catch (error) {
         // Step 6: If anything fails, rollback
         session.abortTransaction()

         throw new ApiError(500, "deletion failed ")
    }
    finally{
        // Step 7: Close session
        await session.endSession()
    }

})


export {
    getAllVideos,
    publishAVideo,
    getVideoById,
    updateVideo
}