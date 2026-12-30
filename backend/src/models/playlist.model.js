import mongoose ,{Schema} from "mongoose"
import mongooseAggregatePaginate from "mongoose-aggregate-paginate-v2"

const playListSchema = new mongoose({
    name:{
        type:String,
        required:true
    },
    description:{
        type:String
    },
    video:{
        type:Schema.Types.ObjectId,
        ref:"Video"
    },
    owner:{
        type:Schema.Types.ObjectId,
        ref:"User"
    }
},{timestamps:true})



playListSchema.plugin(mongooseAggregatePaginate)

export const PlayList = mongoose.model("PlayList", playListSchema) 