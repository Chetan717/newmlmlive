import React, { useState, useEffect } from "react";
import ImageUploadSquare from "./ImageUploadSquare";
import { sanitizeAmount, sanitizeFormValue } from "../utils/inputSanitize";

const IncomeForm = ({ initial, submitRef, onPreviewChange, errors = {} }) => {

  const [formData, setFormData] = useState(initial || {
    amount: "",
    noOfDay: "",
    typeOfIncome: "Day",
    proofImage: null,
  });


  useEffect(() => {
    onPreviewChange?.(formData);
  }, [formData, onPreviewChange]);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    let sanitizedValue = value;
    if (name === "amount") {
      sanitizedValue = sanitizeAmount(value);
    } else if (name === "noOfDay") {
      sanitizedValue = sanitizeFormValue(value, 40);
    } else {
      sanitizedValue = sanitizeFormValue(value, 40);
    }
    setFormData((prev) => ({ ...prev, [name]: sanitizedValue }));
  };

  const handleIncomeTypeChange = (type) => {
    setFormData((prev) => ({ ...prev, typeOfIncome: type }));
  };

  const handleImageSelect = (imageData) => {
    setFormData((prev) => ({ ...prev, proofImage: imageData }));
  };

  React.useImperativeHandle(submitRef, () => () => formData);

  return (
    <div className="rounded-2xl border border-border bg-background p-4 space-y-4">
      <div className="flex items-center gap-2 mb-1">
        <div className="w-1 h-4 rounded-full bg-accent flex-shrink-0" />
        <p className="text-[13px] font-bold text-foreground">Income Details</p>
      </div>

      <div className="flex flex-row gap-1 w-full justify-center items-center">
        <div className="flex flex-col justify-center w-full items-start gap-3  ">
          {/* Amount */}
          <div className="w-full">
            <label className="text-[11px] font-semibold text-foreground/60 block mb-1.5">
              Amount <span className="text-danger">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[14px] font-bold text-accent/70">
                ₹
              </span>
              <input
                type="number"
                name="amount"
                value={formData.amount}
                onChange={handleInputChange}
                placeholder="0000"
                className={`w-full h-11 pl-8 pr-3 rounded-xl border bg-background focus:ring-2 outline-none transition-all text-[13px] font-medium text-foreground placeholder:text-muted-foreground/50 ${errors.amount ? "border-danger focus:border-danger focus:ring-danger/15" : "border-border focus:border-accent focus:ring-accent/15"}`}
                min="0"
                maxLength={7}
              />
            </div>
            {errors.amount && (
              <p className="text-[11px] text-danger mt-1">{errors.amount}</p>
            )}
          </div>
          <div className="w-full">
            <label className="text-[11px] font-semibold text-foreground/60 block mb-1.5">
              No of Days <span className="text-danger">*</span>
            </label>
            <input
              type="number"
              name="noOfDay"
              value={formData.noOfDay}
              onChange={handleInputChange}
              placeholder="0"
              className={`w-full h-11 px-3 rounded-xl border bg-background focus:ring-2 outline-none transition-all text-[13px] font-medium text-foreground placeholder:text-muted-foreground/50 ${errors.noOfDay ? "border-danger focus:border-danger focus:ring-danger/15" : "border-border focus:border-accent focus:ring-accent/15"}`}
              min="0"
            />
            {errors.noOfDay && (
              <p className="text-[11px] text-danger mt-1">{errors.noOfDay}</p>
            )}
          </div>
        </div>
        {/* <div className="flex flex-col  w-[40%] h-full  ">
      
          <div
            className={
              errors.proofImage ? "rounded-xl border-2 border-danger" : "h-full w-full"
            }
          >
            <ImageUploadSquare
              onImageSelect={handleImageSelect}
              previewImage={formData.proofImage}
              label="Proof Image"
            />
          </div>
          {errors.proofImage && (
            <p className="text-[11px] text-danger mt-1">{errors.proofImage}</p>
          )}
        </div> */}
      </div>

      <div>
        <label className="text-[11px] font-semibold text-foreground/60 block mb-1.5">
          Type of Income <span className="text-danger">*</span>
        </label>
        <div className="poster-options grid grid-cols-4 gap-1.5">
          {["Day", "Week", "Month", "Year"].map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => handleIncomeTypeChange(type)}
              className={`px-1 py-2 rounded-xl text-[12px] font-bold transition-all ${
                formData.typeOfIncome === type
                  ? "bg-accent text-white shadow-md shadow-accent/20"
                  : "bg-muted/40 text-foreground/70 border border-border hover:border-accent/40"
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
export default IncomeForm;
