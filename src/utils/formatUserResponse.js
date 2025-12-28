export const formatUserResponse = (user) => {
  return {
    _id: user._id,
    name: user.name,
    email: user.email,
    mobileNumber: user.mobileNumber,
    profileImage: user.profileImage,

    // Subscription Fields
    subscriptionStatus: user.subscriptionStatus,
    subscriptionAmount: user.subscriptionAmount,
    subscriptionStart: user.subscriptionStartDate,
    subscriptionEnd: user.subscriptionExpiryDate,
  };
};
