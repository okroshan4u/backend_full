import { asyncHandler } from "../utils/asyncHandler.js"
import {ApiError} from "../utils/ApiError.js"
import {User} from "../models/user.models.js"
import { uploadOnCloudinary } from "../utils/cloudinary.js"
import { ApiResponse } from "../utils/ApiResponse.js"
import mongoose from "mongoose"
import jwt from "jsonwebtoken"


const generateAccessAndRefreshToken = async(userId) =>{
    try {
        const user = await User.findById(userId)
        const accessToken = user.generateAccessToken()
        const refreshToken = user.generateRefreshToken()

        user.refreshToken = refreshToken
        // saving in user (basically in database so every thing which in model user that will get cicked in and hence require validation for that solution is below)

        await user.save({validateBeforeSave: false})

        return {accessToken, refreshToken}

    } catch (error) {
        throw new ApiError(500, "Something went wrong while generating the access token")
    }
}


const registerUser = asyncHandler( async (req , res)=>{
    // get user details from backend
    // validation - not empty
    // check if user already exists: username
    // check for images , check for avatar
    // create user object - create entry in db
    // remove password and refres token field from response
    // check for user creation
    // return res

    const {fullname, email, username,password} = req.body
    console.log("email", email);

    console.log(req.body)

    if([fullname,email,username,password].some((field)=> field?.trim() === "")){
        throw new ApiError(400, "All fileds are required")
    }

    const existedUser = await User.findOne({
        $or:[{username},{email}]
    })
    if(existedUser){
        throw new ApiError(409, "User with email or username already exists")
    }

    const avatarLocalPath =  req.files?.avatar[0]?.path;
    // const coverImageLocalPath =  req.files?.coverImage[0]?.path;

    let coverImageLocalPath;

    if(req.files && Array.isArray(req.files.coverImage) && req.files.coverImage.length > 0){
        coverImageLocalPath = req.files.coverImage[0].path;
    }


    // console.log(req.files);
    console.log(avatarLocalPath);
    // console.log(avatar);


    if(!avatarLocalPath){
        throw new ApiError(400, "Avatar file is required")
    }
    const avatar = await uploadOnCloudinary(avatarLocalPath);
    const coverImage = await uploadOnCloudinary(coverImageLocalPath)
    
    if(!avatar){
        throw new ApiError(400, "Avatar file is required")
    }

    const user = await User.create({
        fullname,
        avatar:avatar.url,
        coverImage:coverImage?.url || "",
        email,
        password,
        username:username.toLowerCase()
    })

    // checking the user is created or not and then deselecting(or removing the fields which do not want )
    const createdUser = await User.findById(user._id).select(
        "-password -refreshToken"
    )

    if(!createdUser){
        throw new ApiError(500,"Something went wrong while registering the user")
    }

    return res.status(201).json(
        new ApiResponse(200,createdUser, "User registered successfully !")
    )


}) 


const loginUser = asyncHandler(async (req, res)=>{
    // req body -> data
    // username or email
    //find the user
    //password check
    //access and refresh token
    // send cookies for the user

    const {email, username,password} = req.body;

    if(!username || !email){
        throw new ApiError(400, "email or username is required for login")
    }

    // Use below one if you want user to make login with either email or username, but not both.
    // if (!(username || email)) {
    //     throw new ApiError(400, "Username or email is required");
    // }

    const user = await User.findOne({
        $or:[{email},{username}]
    })

    if(!user){
        throw new ApiError(404, "User does not exist")
    }
    // here User and user are different; User is comming from mongoose which we made from mongoose model
    // so User will have the methods of mongoose and will not have the method that we have created

    // user this user will have all the method that we created for checking the user 
    // password field etc
    const isPasswordValid = await user.isPasswordCorrect(password)

    if(!isPasswordValid){
        throw new ApiError(401, "Invalid user credentials")
    }
    const {accessToken, refreshToken} = await generateAccessAndRefreshToken(user._id)
    // now here we have user which is comming from the line 119 so when we took the user 
    // from that line our refreshToken is empty since we call the method at line 136
    // hence we will have empty refreshToken so to get the refreshToken we have 2 options 
    // 1. update the user here 
    // 2. hit a new request to the database and get the refreshToken
    // now question is that if hitting the database is expesive then update the user here only 
    // or if it is not then hit the database ( apply the method accordigly )

const loggedInUser = await User.findById(user._id).select("-password -refreshToken")

        const options = {
            httpOnly:true,
            secure:true
        }

        return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", refreshToken, options)
        .json(
            new ApiResponse(
                200,
                {
                    user:loggedInUser,accessToken,
                    refreshToken
                },
                "User logged In Successfully"
            )
        )
    

})

const logoutUser = asyncHandler(async(req, res)=>{
    await User.findByIdAndUpdate(
        req.user._id,
        // {
        //     $set: {
        //         refreshToken: undefined // here deleted the refreshToken of the loggedIn user to logout
        //     }
        // },

        // Mongoose ke through undefined set karne par generally us field ko update
        // operation mein omit kar diya jata hai. Isliye existing refreshToken database mein reh sakta hai.
        //Jab tum ye likhte ho:
        //$set: {
        //     refreshToken: undefined
        // }
        //
        //Mongoose generally undefined value ko update operation se omit kar deta hai.
        // Conceptually, MongoDB ko kuch aisa update mil sakta hai: 
        //{
        //     $set: {}
        //}
        //Yaani MongoDB ko refreshToken update karne ka instruction hi nahi mila.


        //$set ke through agar hum kisi field ki value undefined karte hain, toh Mongoose 
        // generally us field ko update operation se omit kar deta hai, jiski wajah se database 
        // mein existing value remove nahi hoti. For example, $set: { refreshToken: undefined } 
        // likhne par existing refreshToken database mein reh sakta hai. Isliye logout ke waqt 
        // $unset: { refreshToken: 1 } use karte hain, jo user document se refreshToken field ko 
        // completely remove kar deta hai. Yahan 1 ka matlab value 1 set karna nahi, balki field 
        // ko delete karna hai.

        {
            $unset: {
                refreshToken: 1 // this removes the field from the document  // use  this if above does not work 
            }
        },
        {
            new:true  // because in response we want the new updated value 
        }
    )

    const options = {
        httpOnly:true,
        secure:true
    }

    return res
    .status(200)
    .clearCookie("accessToken", options)
    .clearCookie("refreshToken", options)
    .json(new ApiResponse(200, {}, "User logged Out"))
    
})


const refreshAccessToken = asyncHandler(async(req, res)=>{
    const incomingRefreshToken =req.cookies.refreshToken || req.body.refreshToken 
    if(!incomingRefreshToken){
        throw new ApiError(401, "Refresh token is required")
    }

    try {
        const decodedToken =jwt.verify(incomingRefreshToken,process.env.REFRESH_TOKEN_SECRET)
    
        const user = await User.findById(decodedToken?._id)
        
        if(!user){
            throw new ApiError(401, "Invalid refresh token")
        }
        
        if(incomingRefreshToken !== user?.refreshToken){
            throw new ApiError(401, "Refresh token is expired or used")
        }
    
        const {accessToken , newRefreshToken} = await generateAccessAndRefreshToken(user?._id)
    
        const options = {
            httpOnly : true,
            secure : true
        }
    
        return res
        .status(200)
        .cookie("accessToken", accessToken, options)
        .cookie("refreshToken", newRefreshToken , options)
        .json(
            new ApiResponse(
                200,
                {accessToken , refreshToken : newRefreshToken},
                "accessToken refreshed successfully"
            )
        )       
    } catch (error) {
        throw new ApiError(401, error?.message || "invalid refreshToken")
    }
    
})


const changeCurrentPassword = asyncHandler(async(req , res)=>{
    const {oldPassword, newPassword} = req.body  // yanha hum maan kar chal rahe hai ki frontend se ye dono filed aa rahi hai oldpassword and newpassword

    const user = await User.findById(req.user?._id)

    const isPasswordValid =  await user.isPasswordCorrect(oldPassword)

    if(!isPasswordValid){
        throw new ApiError(401, "Invalid old password")
    }

    user.password = newPassword

    await user.save({validateBeforeSave: false})

    return res
    .status(200)
    .json(new ApiResponse(200,{}, "Password changed successfully"))


})


const getCurrentUser = asyncHandler(async(req , res)=>{
    return res
    .status(200)
    .json(new ApiResponse(200, req.user , "Current user fetched successfully"))
})

const updateAccountDetails = asyncHandler(async(req, res)=>{
    const {fullname , email} = req.body

    if(!fullname || !email){
        throw new ApiError(401, "All fileds are required")
    }

    const user = await User.findByIdAndUpdate(
        req.user._id ,
        {
            $set: {
                fullname: fullname,
                email: email
            }
        },
        {new : true}
    ).select("-password")

    return res
    .status(200)
    .json(new ApiResponse(200,req.user, "user updated successfully"))
    
})

const updateUserAvatar = asyncHandler(async(req, res)=>{
    const avatarLocalPath = req.file?.path

    if(!avatarLocalPath){
        throw new ApiError(401, "Avatar file is missing || avatarLocalPath")
    }

    const avatar = await uploadOnCloudinary(avatarLocalPath)
    
    if(!avatar?.url){
        throw new ApiError(401, "Error while uploading on cloudinary")
    }

    const user = await User.findByIdAndUpdate(
        req.user._id,
        {
            $set:{
                avatar : avatar.url
            }
        },
        {
            new: true
        }
    ).select("-password")

    return res
    .status(200)
    .json(200 , new ApiResponse(200, "avatar updated successfully"))

})

const updateUserCoverImage = asyncHandler(async(req, res)=>{
    const coverImageLocalPath = req.file?.path

    if(!coverImageLocalPath){
        throw new ApiError(401, "CoverImage file is missing || coverImageLocalPath")
    }
    
    const coverImage = await uploadOnCloudinary(coverImageLocalPath)

    if(!coverImage.url ){
        throw new ApiError(401, "Error while uploading the coverImage on cloudinary")
    }

    const user = User.findByIdAndUpdate(
        req.user?._id,
        {
        $set:{
            coverImage : coverImage.url
        }
        },
        {new: true}
    ).select("-password")

    return res
    .status(200)
    .json(200, new ApiResponse(200, "Cover image uploaded successfully"))
})

const getUserChannelProfile = asyncHandler(async(req, res)=>{
    const {username} = req.params

    if(!username.trim()){
        throw new ApiError(400, "Username is missing")
    }

    const channel = await User.aggregate([
        {
            $match:{
                username : username.toLowerCase()
            }
        },
        {
            $lookup:{
                from:"subscriptions" , // here we are using subscrition model but it will became plural in the mongodb and in lowercase
                localField:"_id",
                foreignField:"channel",
                as:"subscribers"
            }
        },
        {
            $lookup:{
                from:"subscriptions",
                localField:"_id",
                foreignField:"subscriber",
                as:"subscribedTo"
            }
        },
        {
            $addFields:{
                subscribersCount:{
                    $size:"$subscribers"
                },
                channelsSubscribedCount:{
                    $size:"$subscribedTo"
                },
                isSubsscribed:{
                    $cond:{
                        if:{$in:[req.user?._id, "$subscribers.subscriber"]},
                        then:true,
                        else:false
                    }
                }
            }
        },
        {
            $project:{
                fullname:1,
                email:1,
                username:1,
                subscribersCount:1,
                channelsSubscribedCount:1,
                isSubsscribed:1,
                avatar:1,
                coverImage:1

            }
        }
    ])

    if(!channel?.length){
        throw new ApiError(404, "Channel does not exists")
    }

    return res
    .status(200)
    .json(new ApiResponse(200, channel[0] , "User channel fetched successfully"))

})

const getWatchHistory = asyncHandler(async(req, res)=>{
    const user = await User.aggregate([
        {
            $match:{
                _id : new mongoose.Types.ObjectId(req.user._id)
            }
        },
        {
            $lookup:{
                from:"videos",
                localField:"watchHistory",
                foreignField:"_id",
                as: "watchHistory",
                pipeline:[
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
                    }
                ]
            }
        }
    ])

    return res
    .status(200)
    .json(new ApiResponse(200 , user[0].watchHistory, "Watch History fetched successfully"))
})


export {
    registerUser,
    loginUser,
    logoutUser,
    refreshAccessToken,
    changeCurrentPassword,
    getCurrentUser,
    updateAccountDetails,
    updateUserAvatar,
    updateUserCoverImage,
    getUserChannelProfile,
    getWatchHistory
}