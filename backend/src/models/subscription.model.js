import mongoose , {Schema} from "mongoose"


const subscriptionschema = new Schema ({
    subscriber:{
        types : Schema.types.ObjectId,  // One who is subscribing
        ref : "User"
    },


    channel:{
        type : Schema.types.ObjectId, // one to whome subscriber is subscribing
        ref : "User"
    }
},{timestamps: true})


export const Subscription = mongoose.model("Subscription", subscriptionschema) 