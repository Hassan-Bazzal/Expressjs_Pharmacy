import fs from "fs";

// Function to delete a file at the given path
export const deleteFile = (filePath) => {
  // Use fs.unlink to delete the file
  fs.unlink(filePath, (err) => {
    if (err) throw err;
    console.log(filePath + " was deleted");
  });
};