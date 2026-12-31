import { Schema } from "mongoose";
export function softDelete(schema: Schema) {
  schema.add({ isDeleted: Date });
  schema.pre(
    [
      "find",
      "findOne",
      "findOneAndUpdate",
      "countDocuments",
      "updateMany",
      "updateOne",
    ],
    function () {
      this.where({ isDeleted: { $exists: false } });
    },
  );
}
