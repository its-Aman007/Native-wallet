import ratelimit from "../config/upstash.js";

const rateLimiter = async (req, res, next) => {
    try {
        const { success } = await ratelimit.limit("my-rate-limit");

        if (!success) {
            return res.status(429).json({ error: "Too many requests" });
        }
        return next();
    } catch (error) {
        console.error("Error in rate limiter middleware:", error);
        return res.status(503).json({
            error: "Request protection is temporarily unavailable. Please try again shortly.",
        });
    }

};
export default rateLimiter;