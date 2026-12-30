import mongoose ,{Schema} from "mongoose"
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2"

const likeSchema = new Schema({
    comment:{
        type:Schema.Types.ObjectId,
        ref:"Comment"
    },
    tweet:{
        type:Schema.Types.ObjectId,
        ref:"Tweet"
    },
    likedBY:{
        types:Schema.Types.ObjectId,
        ref:"User"
    },
    videos:[{
        type:Schema.Types.ObjectId,
        ref:"Video"
    }]
}, {timestamps:true})




likeSchema.plugin(mongooseAggregatePaginate)

export const like = mongoose.model("Like",videoSchema)