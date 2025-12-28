import mongoose from "mongoose";

const PreviousRelationsSchema = new mongoose.Schema({
  purvPatiName: { type: String, default: "" },
  purvPatniName: { type: String, default: "" },
  purvSasurName: { type: String, default: "" },
  previousAddress: { type: String, default: "" },
});

const ContactReferenceSchema = new mongoose.Schema({
  name: { type: String, default: "" },
  relationWithUser: { type: String, default: "" },
  address: { type: String, default: "" },
  mobileNumber: { type: String, default: "" },
});

const PanjiyanSchema = new mongoose.Schema(
  {
    profileImage: {
      type: String, // URL or file path
      required: true,
    },

    name: { type: String, required: true },
    email: { type: String, required: true },
    mobileNumber: { type: String, required: true },
    gender: { type: String, required: true },

    age: { type: Number, required: true },

    birthDate: { type: String },
    birthTime: { type: String },
    birthPlace: { type: String },

    maritalStatus: { type: String, required: true },

    country: { type: String, default: "भारत" },
    state: { type: String },
    district: { type: String },
    city: { type: String },
    pincode: { type: String },
    residency: { type: String },

    heightInCm: { type: String },
    bloodGroup: { type: String, default: "Unknown" },

    mangalik: { type: Boolean, default: false },
    sharirikDosh: { type: Boolean, default: false },
    sharirikDoshDetail: { type: String },

    fatherName: { type: String },
    motherName: { type: String },
    upjati: { type: String },
    upjatiBandhan: { type: Boolean, default: false },
    nijVanshText: { type: String },
    mamaVanshText: { type: String },
    nakshatra: { type: String },

    highestEducation: { type: String },
    educationDetails: { type: String },
    workType: { type: String },
    profession: { type: String },
    professionDetails: { type: String },

    annualIncome: { type: String },

    afterMarriage: { type: String },

    previousRelations: PreviousRelationsSchema,

    contactReferences: [ContactReferenceSchema],
  },
  { timestamps: true }
);

export default mongoose.model("Panjiyan", PanjiyanSchema);
