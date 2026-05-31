// components/AddRestaurant.tsx
import { apiPost } from "@/api/apis";
import { useSelector } from "react-redux";
import { AppState } from "@/store/storeTypes";
import React, { useState, useEffect } from "react";

type FormState = {
  name: string;
};

type Props = {
  onSave: () => void;
  editData?: {
    canteenName: string;
    fssaiLicense: string;
    address: string;
    adminName: string;
    mobileNumber: string;
    location: string;
    // image: string;
  } | null;
  isEditMode?: boolean;
};

const AddRestaurant: React.FC<Props> = ({ onSave, editData, isEditMode = false }) => {
  const currentUserData = useSelector((state: AppState) => state.currentUserData);
  const [form, setForm] = useState<FormState>({
    name: "",
  });

  const [errors, setErrors] = useState<Partial<FormState>>({});

  // Pre-fill form when in edit mode
  useEffect(() => {
    if (isEditMode && editData) {
      setForm({
        name: editData.canteenName,
      });
    }
  }, [isEditMode, editData]);

  // Validation functions
  const validate = () => {
    const newErrors: Partial<FormState> = {};
    if (!form.name.trim()) newErrors.name = "Canteen name is required";
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setForm(prev => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFocus = (fieldName: keyof FormState) => {
    if (errors[fieldName]) {
      setErrors(prev => ({ ...prev, [fieldName]: undefined }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) return;
    try {
      const payload = {
        name: form.name,
        userId: currentUserData?.id,
      };
      const response = await apiPost('/admin/createCanteen', payload);
      if (response?.data?.message === "Canteen created successfully") {
        // Optionally use response.data.canteenId, response.data.name, response.data.userId
        onSave();
      } else {
        alert("Failed to create canteen.");
      }
    } catch (error) {
      console.error("API call failed:", error);
      alert("Failed to create canteen. Check console for details.");
    }
  };

  return (
    <div className="bg-white rounded-2xl shadow-xl p-8 w-full max-w-xl mx-auto">
      {/* Header */}
      <div className="mb-8 text-center">
        <h2 className="text-2xl font-bold text-black mb-2">
          {isEditMode ? 'Edit Canteen & Admin' : 'Add New Canteen & Admin'}
        </h2>
        <p className="text-gray-600">
          {isEditMode ? 'Update canteen and admin details' : 'Create a new canteen and assign admin details'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-8">
        <div className="bg-gray-50 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-black mb-6 flex items-center">
            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center mr-3">
              <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-4m-5 0H3m2 0h4M9 7h6m-6 4h6m-6 4h6" />
              </svg>
            </div>
            {isEditMode ? 'Edit Canteen Information' : 'Canteen Information'}
          </h3>
          <div className="space-y-2">
            <label className="block text-sm font-semibold text-black">
              Canteen Name <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              onFocus={() => handleFocus('name')}
              placeholder="Enter canteen name"
              disabled={isEditMode}
              className={`w-full px-4 py-3 border rounded-lg text-sm text-black placeholder-gray-400 transition-all duration-200 ${
                isEditMode 
                  ? 'bg-gray-100 border-gray-300 cursor-not-allowed'
                  : errors.name 
                    ? 'border-red-500 bg-red-50 focus:ring-red-200' 
                    : 'border-gray-300 focus:border-blue-500 focus:bg-white'
              } focus:outline-none focus:ring-3`}
            />
            {errors.name && !isEditMode && (
              <p className="text-xs text-red-600 flex items-center mt-1">
                <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                </svg>
                {errors.name}
              </p>
            )}
            {isEditMode && (
              <p className="text-xs text-gray-500 mt-1">Canteen name cannot be changed</p>
            )}
          </div>
        </div>

        {/* Manager Information Section */}
        {/* <div className="bg-gray-50 rounded-xl p-6">
          <h3 className="text-lg font-semibold text-black mb-6 flex items-center">
            <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center mr-3">
              <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            Canteen Manager Details
          </h3>
          
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-black">
                First Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="firstName"
                value={form.firstName}
                onChange={handleChange}
                onFocus={() => handleFocus('firstName')}
                placeholder="Enter first name (letters and spaces only)"
                className={`w-full px-4 py-3 border rounded-lg text-sm text-black placeholder-gray-400 transition-all duration-200 ${
                  errors.firstName 
                    ? 'border-red-500 bg-red-50 focus:ring-red-200' 
                    : 'border-gray-300 focus:border-blue-500 focus:bg-white'
                } focus:outline-none focus:ring-3`}
              />
              {errors.firstName && (
                <p className="text-xs text-red-600 flex items-center mt-1">
                  <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  {errors.firstName}
                </p>
              )}
            </div>
            
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-black">
                Last Name <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                name="lastName"
                value={form.lastName}
                onChange={handleChange}
                onFocus={() => handleFocus('lastName')}
                placeholder="Enter last name (letters and spaces only)"
                className={`w-full px-4 py-3 border rounded-lg text-sm text-black placeholder-gray-400 transition-all duration-200 ${
                  errors.lastName 
                    ? 'border-red-500 bg-red-50 focus:ring-red-200' 
                    : 'border-gray-300 focus:border-blue-500 focus:bg-white'
                } focus:outline-none focus:ring-3`}
              />
              {errors.lastName && (
                <p className="text-xs text-red-600 flex items-center mt-1">
                  <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  {errors.lastName}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-black">
                Mobile Number <span className="text-red-500">*</span>
              </label>
              <input
                type="tel"
                name="mobileNumber"
                value={form.mobileNumber}
                onChange={handleChange}
                onFocus={() => handleFocus('mobileNumber')}
                placeholder="Enter 10-digit mobile (starts with 6-9)"
                maxLength={10}
                className={`w-full px-4 py-3 border rounded-lg text-sm text-black placeholder-gray-400 transition-all duration-200 ${
                  errors.mobileNumber 
                    ? 'border-red-500 bg-red-50 focus:ring-red-200' 
                    : 'border-gray-300 focus:border-blue-500 focus:bg-white'
                } focus:outline-none focus:ring-3`}
              />
              {errors.mobileNumber && (
                <p className="text-xs text-red-600 flex items-center mt-1">
                  <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  {errors.mobileNumber}
                </p>
              )}
            </div>
            
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-black">
                Email Address <span className="text-gray-400">(Optional)</span>
              </label>
              <input
                type="email"
                name="emailAddress"
                value={form.emailAddress}
                onChange={handleChange}
                onFocus={() => handleFocus('emailAddress')}
                placeholder="Enter email address"
                className={`w-full px-4 py-3 border rounded-lg text-sm text-black placeholder-gray-400 transition-all duration-200 ${
                  errors.emailAddress 
                    ? 'border-red-500 bg-red-50 focus:ring-red-200' 
                    : 'border-gray-300 focus:border-blue-500 focus:bg-white'
                } focus:outline-none focus:ring-3`}
              />
              {errors.emailAddress && (
                <p className="text-xs text-red-600 flex items-center mt-1">
                  <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
                  </svg>
                  {errors.emailAddress}
                </p>
              )}
            </div>
          </div>
        </div> */}

        {/* Action Buttons */}
        <div className="flex justify-end space-x-4 pt-6 border-t border-gray-200">
          <button
            type="button"
            onClick={onSave}
            className="px-6 py-3 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="px-8 py-3 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-3 focus:ring-blue-200 transition-all duration-200 shadow-lg"
          >
            {isEditMode ? 'Update Canteen' : 'Save Canteen'}
          </button>
        </div>
      </form>
    </div>
  );
};

export default AddRestaurant;
