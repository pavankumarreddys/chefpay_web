import { useState, useEffect } from "react";
import { checkInternet } from "@/utils/network";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  ArrowRight,
  Smartphone,
  Shield,
  KeyRound,
  Eye,
  EyeOff,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { apiGet, apiPostWithoutToken } from "@/api/apis";
import { loginWithPin as offlineLoginWithPin } from "@/offline";
import { useDispatch, useSelector } from "react-redux";
import USER_ROLE, { getDeviceId } from "@/utils/utils";
import { AppState } from "@/store/storeTypes";

const Login = () => {
  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [step, setStep] = useState(1);
  const [loginMethod, setLoginMethod] = useState<"otp" | "pin">("otp");
  const [isLoading, setIsLoading] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [toast, setToast] = useState(null);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const currentUserData = useSelector(
    (state: AppState) => state.currentUserData,
  );

  // Track online/offline status — auto-switch to PIN when offline
  useEffect(() => {
    // On mount, check internet status
    const check = async () => {
      const online = await checkInternet();
      setIsOnline(online);
      if (!online) {
        setLoginMethod("pin");
      }
    };
    check();
  }, []);

  // If user is already logged in (token exists + user data loaded), redirect away from login
  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (token && currentUserData?.role) {
      const role = currentUserData.role;
      if (role === USER_ROLE.ADMIN) {
        navigate("/admin-dashboard", { replace: true });
      } else if (role === USER_ROLE.CANTEEN_MANAGER) {
        navigate("/restaurant-manager-dashboard", { replace: true });
      } else if (role === USER_ROLE.STAFF) {
        navigate("/restaurant-staff-items", { replace: true });
      }
    }
  }, [currentUserData, navigate]);

  const showToast = (title, description, variant = "default") => {
    setToast({ title, description, variant });
    setTimeout(() => setToast(null), 4000);
  };

  const handleMobileSubmit = async () => {
    if (!/^\d{10}$/.test(mobile)) {
      showToast(
        "Invalid Mobile Number",
        "Please enter a valid 10-digit mobile number.",
        "destructive",
      );
      return;
    }

    // OTP requires internet — nudge user to PIN login if offline
    const online = await checkInternet();
    if (!online) {
      showToast(
        "No Internet",
        "OTP login requires internet. Please use PIN login instead.",
        "destructive",
      );
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiPostWithoutToken("/auth/login", { mobile });
      console.log("Mobile number submitted successfully:", response);
      if (response.status === 200) {
        showToast(
          "OTP Sent",
          "A one-time password has been sent to your mobile.",
        );
        setStep(2);
      }
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Failed to send OTP";
      console.error("Error submitting mobile number:", error);
      showToast("Error", errorMessage, "destructive");
      setIsLoading(false);
      return;
    }

    setIsLoading(false);
  };

  const handleOtpSubmit = async () => {
    if (!/^\d{6}$/.test(otp)) {
      showToast(
        "Invalid OTP",
        "Please enter a valid 6-digit OTP.",
        "destructive",
      );
      return;
    }

    setIsLoading(true);

    try {
      const response = await apiPostWithoutToken("/auth/verifyOtp", {
        otp,
        mobile,
        deviceId: await getDeviceId(),
      });

      console.log("verifyOtp", response);

      if (response.status === 200) {
        showToast("Login Successful", "Welcome to your dashboard!");

        const userData = response.data.user;
        console.log("userData", userData);

        if (userData) {
          localStorage.setItem("accessToken", response.data.token);
          const role = userData.role;
          console.log("userDatarole", role);

          dispatch({ type: "currentUserData", payload: userData });
          dispatch({ type: "role", payload: role });

          //  || "restaurant-manager";
          setTimeout(() => {
            if (role === USER_ROLE.ADMIN) {
              navigate("/admin-dashboard", { replace: true });
            } else if (role === USER_ROLE.CANTEEN_MANAGER) {
              navigate("/restaurant-manager-dashboard", { replace: true });
            } else if (role === USER_ROLE.STAFF) {
              navigate("/restaurant-staff-items", { replace: true });
            }
          }, 1500);
        }
      }

      setOtp("");
      setMobile("");
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Failed to send OTP";
      console.error("Error submitting mobile number:", error);
      showToast("Error", errorMessage, "destructive");
      setIsLoading(false);
      return;
    }

    setIsLoading(false);
  };

  // checkInternet is now imported from utils/network

  const handlePinSubmit = async () => {
    if (!/^\d{10}$/.test(mobile)) {
      showToast(
        "Invalid Mobile Number",
        "Please enter a valid 10-digit mobile number.",
        "destructive",
      );
      return;
    }
    if (!pin || pin.length < 4) {
      showToast(
        "Invalid PIN",
        "Please enter a valid PIN (minimum 4 digits).",
        "destructive",
      );
      return;
    }

    setIsLoading(true);
    const status = await checkInternet();
    console.log("handlePinSubmitboom", status);

    // ── Offline: authenticate using IndexedDB ──
    if (!status) {
      try {
        console.log("📴 Attempting offline PIN login");
        const result = await offlineLoginWithPin(mobile, pin);

        if (result.success && result.user && result.token) {
          showToast("Login Successful", "Welcome! (offline mode)");

          localStorage.setItem("accessToken", result.token);
          const role = result.user.role;

          dispatch({ type: "currentUserData", payload: result.user });
          dispatch({ type: "role", payload: role });

          setTimeout(() => {
            if (role === USER_ROLE.ADMIN) {
              navigate("/admin-dashboard", { replace: true });
            } else if (role === USER_ROLE.CANTEEN_MANAGER) {
              navigate("/restaurant-manager-dashboard", { replace: true });
            } else if (role === USER_ROLE.STAFF) {
              navigate("/restaurant-staff-items", { replace: true });
            }
          }, 1500);
        } else {
          showToast("Login Failed", result.message, "destructive");
        }
      } catch (error) {
        console.error("Offline PIN login error:", error);
        showToast(
          "Error",
          "Offline login failed. Please try again.",
          "destructive",
        );
      }
      setIsLoading(false);
      return;
    }

    // ── Online: call backend API ──
    try {
      const response = await apiPostWithoutToken("/auth/loginWithPin", {
        mobile,
        pin,
        deviceId: await getDeviceId(),
      });

      console.log("loginWithPin", response);

      if (response.status === 200) {
        showToast("Login Successful", "Welcome to your dashboard!");

        const userData = response.data.user;
        console.log("userData", userData);

        if (userData) {
          localStorage.setItem("accessToken", response.data.token);
          const role = userData.role;
          console.log("userDatarole", role);

          dispatch({ type: "currentUserData", payload: userData });
          dispatch({ type: "role", payload: role });

          setTimeout(() => {
            if (role === USER_ROLE.ADMIN) {
              navigate("/admin-dashboard", { replace: true });
            } else if (role === USER_ROLE.CANTEEN_MANAGER) {
              navigate("/restaurant-manager-dashboard", { replace: true });
            } else if (role === USER_ROLE.STAFF) {
              navigate("/restaurant-staff-items", { replace: true });
            }
          }, 1500);
        }
      }

      setPin("");
      setMobile("");
    } catch (error) {
      const errorMessage =
        error.response?.data?.message || "Failed to login with PIN";
      console.error("Error logging in with PIN:", error);
      showToast("Error", errorMessage, "destructive");
      setIsLoading(false);
      return;
    }

    setIsLoading(false);
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-gradient-to-br from-slate-900 via-purple-900 to-slate-900">
      {/* Animated 3D Background */}
      <div className="absolute inset-0">
        {/* Geometric shapes */}
        <div className="geometric-bg">
          <div className="shape shape-1"></div>
          <div className="shape shape-2"></div>
          <div className="shape shape-3"></div>
          <div className="shape shape-4"></div>
          <div className="shape shape-5"></div>
          <div className="shape shape-6"></div>
        </div>

        {/* Floating food icons */}
        <div className="food-particles">
          {["🍕", "🍔", "🍎", "🌮", "🍦", "🍰", "🥗", "🍜"].map(
            (emoji, index) => (
              <div key={index} className={`food-particle food-${index + 1}`}>
                {emoji}
              </div>
            ),
          )}
        </div>

        {/* Gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-tr from-black/20 via-transparent to-purple-500/10"></div>
      </div>

      {/* Main Content */}
      <div className="relative z-10 min-h-screen flex items-center justify-center p-4">
        <div className="w-full max-w-md">
          {/* Offline banner */}
          {!isOnline && (
            <div className="mb-4 px-4 py-3 rounded-lg bg-amber-500/20 border border-amber-500/40 text-amber-100 text-center text-sm backdrop-blur-md">
              📴 <span className="font-semibold">You are offline.</span> Use PIN
              login to access your account.
            </div>
          )}

          {/* 3D Card Container */}
          <div className="card-3d-container">
            <Card className="login-card backdrop-blur-xl bg-white/10 border-white/20 shadow-2xl">
              <CardHeader className="text-center space-y-2 pb-8">
                <div className="mx-auto w-20 h-20 bg-gradient-to-br from-purple-500 to-pink-500 rounded-full flex items-center justify-center mb-4 shadow-lg">
                  {step === 1 && loginMethod === "otp" ? (
                    <Smartphone className="w-10 h-10 text-white" />
                  ) : step === 1 && loginMethod === "pin" ? (
                    <KeyRound className="w-10 h-10 text-white" />
                  ) : (
                    <Shield className="w-10 h-10 text-white" />
                  )}
                </div>
                <CardTitle className="text-3xl sm:text-4xl font-bold text-white">
                  {step === 1 ? "Welcome Back" : "Verify Identity"}
                </CardTitle>
                <p className="text-gray-300 text-sm">
                  {step === 1 && loginMethod === "otp"
                    ? "Enter your mobile to continue"
                    : step === 1 && loginMethod === "pin"
                      ? "Enter your mobile and PIN to login"
                      : "Enter the OTP sent to your phone"}
                </p>
              </CardHeader>

              <CardContent className="space-y-6">
                {step === 1 && loginMethod === "otp" ? (
                  <div className="space-y-4">
                    <div className="relative">
                      <Input
                        type="tel"
                        placeholder="10-digit mobile number"
                        value={mobile}
                        onChange={(e) =>
                          setMobile(e.target.value.replace(/\D/g, ""))
                        }
                        className="input-3d h-14 text-lg pl-6 bg-white/5 border-white/20 text-white placeholder-gray-400 focus:bg-white/10 transition-all duration-300"
                        maxLength={10}
                        disabled={isLoading}
                      />
                      <div className="absolute right-4 top-1/2 transform -translate-y-1/2">
                        <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                      </div>
                    </div>

                    <Button
                      className="btn-3d w-full h-14 text-lg font-semibold bg-gradient-to-r from-purple-500 to-pink-500 hover:from-purple-600 hover:to-pink-600 transform hover:scale-105 transition-all duration-300 shadow-lg hover:shadow-xl"
                      onClick={handleMobileSubmit}
                      disabled={isLoading || mobile.length !== 10}
                    >
                      {isLoading ? (
                        <div className="flex items-center space-x-2">
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          <span>Sending OTP...</span>
                        </div>
                      ) : (
                        <>
                          Send OTP <ArrowRight className="ml-2 h-5 w-5" />
                        </>
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      className="w-full text-gray-300 hover:text-white hover:bg-white/10"
                      onClick={() => {
                        setLoginMethod("pin");
                        setMobile("");
                        setOtp("");
                      }}
                      disabled={isLoading}
                    >
                      <KeyRound className="mr-2 h-4 w-4" />
                      Login with PIN instead
                    </Button>
                  </div>
                ) : step === 1 && loginMethod === "pin" ? (
                  <div className="space-y-4">
                    <div className="relative">
                      <Input
                        type="tel"
                        placeholder="10-digit mobile number"
                        value={mobile}
                        onChange={(e) =>
                          setMobile(e.target.value.replace(/\D/g, ""))
                        }
                        className="input-3d h-14 text-lg pl-6 bg-white/5 border-white/20 text-white placeholder-gray-400 focus:bg-white/10 transition-all duration-300"
                        maxLength={10}
                        disabled={isLoading}
                      />
                      <div className="absolute right-4 top-1/2 transform -translate-y-1/2">
                        <div className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></div>
                      </div>
                    </div>

                    <div className="relative">
                      <Input
                        type={showPin ? "text" : "password"}
                        placeholder="Enter your PIN"
                        value={pin}
                        onChange={(e) =>
                          setPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                        }
                        className="input-3d h-14 text-lg text-center tracking-[0.3em] bg-white/5 border-white/20 text-white placeholder-gray-400 focus:bg-white/10 transition-all duration-300 pr-12"
                        maxLength={6}
                        disabled={isLoading}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPin(!showPin)}
                        className="absolute right-4 top-1/2 transform -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                        tabIndex={-1}
                      >
                        {showPin ? (
                          <EyeOff className="h-5 w-5" />
                        ) : (
                          <Eye className="h-5 w-5" />
                        )}
                      </button>
                    </div>

                    <Button
                      className="btn-3d w-full h-14 text-lg font-semibold bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 transform hover:scale-105 transition-all duration-300 shadow-lg hover:shadow-xl"
                      onClick={handlePinSubmit}
                      disabled={
                        isLoading || mobile.length !== 10 || pin.length < 4
                      }
                    >
                      {isLoading ? (
                        <div className="flex items-center space-x-2">
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          <span>Logging in...</span>
                        </div>
                      ) : (
                        <>
                          Login with PIN <ArrowRight className="ml-2 h-5 w-5" />
                        </>
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      className="w-full text-gray-300 hover:text-white hover:bg-white/10"
                      onClick={() => {
                        setLoginMethod("otp");
                        setMobile("");
                        setPin("");
                      }}
                      disabled={isLoading || !isOnline}
                    >
                      <Smartphone className="mr-2 h-4 w-4" />
                      {isOnline
                        ? "Login with OTP instead"
                        : "OTP unavailable offline"}
                    </Button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="relative">
                      <Input
                        type="text"
                        placeholder="6-digit OTP"
                        value={otp}
                        onChange={(e) =>
                          setOtp(e.target.value.replace(/\D/g, ""))
                        }
                        className="input-3d h-14 text-lg text-center tracking-[0.5em] bg-white/5 border-white/20 text-white placeholder-gray-400 focus:bg-white/10 transition-all duration-300"
                        maxLength={6}
                        disabled={isLoading}
                      />
                    </div>

                    <Button
                      className="btn-3d w-full h-14 text-lg font-semibold bg-gradient-to-r from-green-500 to-blue-500 hover:from-green-600 hover:to-blue-600 transform hover:scale-105 transition-all duration-300 shadow-lg hover:shadow-xl"
                      onClick={handleOtpSubmit}
                      disabled={isLoading || otp.length !== 6}
                    >
                      {isLoading ? (
                        <div className="flex items-center space-x-2">
                          <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                          <span>Verifying...</span>
                        </div>
                      ) : (
                        <>
                          Verify & Login <ArrowRight className="ml-2 h-5 w-5" />
                        </>
                      )}
                    </Button>

                    <Button
                      variant="ghost"
                      className="w-full text-gray-300 hover:text-white hover:bg-white/10"
                      onClick={() => {
                        setStep(1);
                        setOtp("");
                      }}
                      disabled={isLoading}
                    >
                      ← Back to mobile entry
                    </Button>
                  </div>
                )}

                <div className="text-center pt-4">
                  <p className="text-sm text-gray-400">
                    {step === 1 &&
                      loginMethod === "otp" &&
                      "We'll send a secure OTP to your mobile"}
                    {step === 1 &&
                      loginMethod === "pin" &&
                      "Use your assigned PIN to login quickly"}
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed top-4 right-4 z-50 p-4 rounded-lg shadow-lg backdrop-blur-md transform transition-all duration-300 ${
            toast.variant === "destructive"
              ? "bg-red-500/20 border border-red-500/30 text-red-100"
              : "bg-green-500/20 border border-green-500/30 text-green-100"
          }`}
        >
          <h4 className="font-semibold">{toast.title}</h4>
          <p className="text-sm opacity-90">{toast.description}</p>
        </div>
      )}

      {/* Enhanced Styles */}
      <style>{`
        /* 3D Card Styles */
        .card-3d-container {
          perspective: 1000px;
        }
        
        .login-card {
          transform-style: preserve-3d;
          animation: cardFloat 6s ease-in-out infinite;
        }
        
        @keyframes cardFloat {
          0%, 100% { transform: translateY(0) rotateX(0) rotateY(0); }
          50% { transform: translateY(-10px) rotateX(2deg) rotateY(1deg); }
        }

        /* 3D Input Effects */
        .input-3d {
          box-shadow: 
            0 4px 8px rgba(0, 0, 0, 0.3),
            inset 0 1px 0 rgba(255, 255, 255, 0.1);
        }
        
        .input-3d:focus {
          box-shadow: 
            0 8px 16px rgba(139, 69, 19, 0.4),
            inset 0 1px 0 rgba(255, 255, 255, 0.2),
            0 0 0 3px rgba(139, 69, 19, 0.1);
          transform: translateY(-2px);
        }

        /* 3D Button Effects */
        .btn-3d {
          box-shadow: 
            0 6px 12px rgba(0, 0, 0, 0.3),
            inset 0 1px 0 rgba(255, 255, 255, 0.2);
        }
        
        .btn-3d:hover {
          box-shadow: 
            0 12px 24px rgba(0, 0, 0, 0.4),
            inset 0 1px 0 rgba(255, 255, 255, 0.3);
        }
        
        .btn-3d:active {
          transform: translateY(2px) scale(0.98);
        }

        /* Geometric Background */
        .geometric-bg {
          position: absolute;
          width: 100%;
          height: 100%;
          overflow: hidden;
        }
        
        .shape {
          position: absolute;
          opacity: 0.1;
          background: linear-gradient(45deg, #8B4513, #D2691E, #CD853F);
          border-radius: 20% 40% 60% 80%;
          animation: morphFloat 15s ease-in-out infinite;
        }
        
        .shape-1 { width: 120px; height: 120px; top: 10%; left: 10%; animation-delay: 0s; }
        .shape-2 { width: 80px; height: 80px; top: 20%; right: 15%; animation-delay: 2s; }
        .shape-3 { width: 150px; height: 100px; bottom: 20%; left: 20%; animation-delay: 4s; }
        .shape-4 { width: 100px; height: 120px; top: 50%; right: 10%; animation-delay: 6s; }
        .shape-5 { width: 90px; height: 90px; bottom: 10%; right: 30%; animation-delay: 8s; }
        .shape-6 { width: 110px; height: 80px; top: 30%; left: 50%; animation-delay: 10s; }
        
        @keyframes morphFloat {
          0%, 100% { 
            transform: translateY(0) rotate(0deg) scale(1);
            border-radius: 20% 40% 60% 80%;
          }
          25% { 
            transform: translateY(-20px) rotate(90deg) scale(1.1);
            border-radius: 60% 20% 80% 40%;
          }
          50% { 
            transform: translateY(-40px) rotate(180deg) scale(0.9);
            border-radius: 40% 80% 20% 60%;
          }
          75% { 
            transform: translateY(-20px) rotate(270deg) scale(1.1);
            border-radius: 80% 60% 40% 20%;
          }
        }

        /* Food Particles */
        .food-particles {
          position: absolute;
          width: 100%;
          height: 100%;
          pointer-events: none;
        }
        
        .food-particle {
          position: absolute;
          font-size: 2rem;
          opacity: 0.3;
          animation: foodFloat 12s infinite ease-in-out;
          filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.3));
        }
        
        .food-1 { top: 15%; left: 15%; animation-duration: 10s; animation-delay: 0s; }
        .food-2 { top: 25%; right: 20%; animation-duration: 14s; animation-delay: 2s; }
        .food-3 { top: 45%; left: 8%; animation-duration: 11s; animation-delay: 4s; }
        .food-4 { bottom: 25%; right: 15%; animation-duration: 13s; animation-delay: 6s; }
        .food-5 { top: 35%; right: 45%; animation-duration: 9s; animation-delay: 8s; }
        .food-6 { bottom: 15%; left: 25%; animation-duration: 12s; animation-delay: 10s; }
        .food-7 { top: 60%; left: 60%; animation-duration: 8s; animation-delay: 12s; }
        .food-8 { bottom: 35%; right: 55%; animation-duration: 15s; animation-delay: 14s; }
        
        @keyframes foodFloat {
          0%, 100% { 
            transform: translateY(0) rotate(0deg) scale(1);
            opacity: 0.3;
          }
          25% { 
            transform: translateY(-30px) rotate(90deg) scale(1.2);
            opacity: 0.5;
          }
          50% { 
            transform: translateY(-50px) rotate(180deg) scale(0.8);
            opacity: 0.4;
          }
          75% { 
            transform: translateY(-30px) rotate(270deg) scale(1.1);
            opacity: 0.6;
          }
        }

        /* Responsive Design */
        @media (max-width: 640px) {
          .login-card {
            margin: 1rem;
          }
          
          .food-particle {
            font-size: 1.5rem;
          }
          
          .shape {
            opacity: 0.05;
          }
          
          .shape-1, .shape-3 { width: 80px; height: 80px; }
          .shape-2, .shape-5 { width: 60px; height: 60px; }
          .shape-4, .shape-6 { width: 70px; height: 70px; }
        }
        
        @media (max-width: 480px) {
          .card-3d-container {
            padding: 0.5rem;
          }
        }
      `}</style>

      {/* App Version at Bottom */}
      <div className="absolute bottom-4 left-0 w-full flex justify-center z-20 pointer-events-none">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium tracking-wide text-white/60 border border-white/[0.18] px-3 py-1 rounded-full select-none">
          <span className="w-1.5 h-1.5 rounded-full bg-green-400 shadow-[0_0_6px_#4ade80aa]" />
          v1.1.6
        </span>
      </div>
    </div>
  );
};

export default Login;
